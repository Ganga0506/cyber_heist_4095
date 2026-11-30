"""Request boundaries shared by gameplay and authentication."""

import asyncio
import json
import logging
import os
import time
from collections import OrderedDict
from ipaddress import ip_address, ip_network

from starlette.datastructures import Headers, MutableHeaders
from starlette.responses import JSONResponse

from console_guard import MAX_ACTIVE

logger = logging.getLogger("uvicorn.error.security")
MAX_BODY = 8192
WINDOW_SECONDS = 60
MAX_BUCKETS = 10_000
CLASSROOM_AUTH_LIMIT = 300
CLASSROOM_GAMEPLAY_LIMIT = 1800
CLASSROOM_LOGIN_LIMIT = 8
CLASSROOM_WAIT_SECONDS = 30
CLASSROOM_QUEUE_LIMIT = 64


class RequestSlots:
    def __init__(self, active, queue_limit=CLASSROOM_QUEUE_LIMIT):
        self.slots = asyncio.Semaphore(active)
        self.waiting = 0
        self.queue_limit = queue_limit

    async def run(self, action, receiver, classroom):
        if self.slots.locked():
            if not classroom or self.waiting >= self.queue_limit:
                return False
            self.waiting += 1
            try:
                async with asyncio.timeout(CLASSROOM_WAIT_SECONDS):
                    await self.slots.acquire()
            except TimeoutError:
                return False
            finally:
                self.waiting -= 1
        else:
            await self.slots.acquire()
        try:
            await action(receiver)
        finally:
            self.slots.release()
        return True


class RequestGuard:
    def __init__(self, app, production=False):
        self.app = app
        self.production = production
        self.buckets = OrderedDict()
        self.auth_slots = RequestSlots(4)
        self.console_slots = RequestSlots(MAX_ACTIVE)
        # Auth, console, and general API slots together stay below SQLite's
        # default connection pool and overflow capacity.
        self.gameplay_slots = RequestSlots(6, queue_limit=256)
        self.classroom_networks = tuple(
            ip_network(value.strip())
            for value in os.getenv("CYBERHEIST_CLASSROOM_NETWORKS", "").split(",")
            if value.strip()
        ) if production else ()
        if any(network.prefixlen == 0 for network in self.classroom_networks):
            raise ValueError("Classroom networks must be specific school IP ranges")

    def classroom_client(self, host):
        if not self.classroom_networks:
            return False
        try:
            address = ip_address(host)
        except ValueError:
            return False
        return any(address in network for network in self.classroom_networks)

    def rate_limited(self, client, group, limit):
        now = time.monotonic()
        while self.buckets and next(iter(self.buckets.values()))[0] <= now:
            self.buckets.popitem(last=False)
        key = (client, group)
        entry = self.buckets.get(key)
        if entry is None:
            if len(self.buckets) >= MAX_BUCKETS:
                return True
            self.buckets[key] = (now + WINDOW_SECONDS, 1)
            return False
        expires, count = entry
        self.buckets[key] = (expires, count + 1)
        return count >= limit

    def classroom_login_limited(self, host, body):
        try:
            payload = json.loads(body)
        except (ValueError, RecursionError):
            # The request handler owns JSON validation and its error response.
            return False
        username = payload.get("username") if isinstance(payload, dict) else None
        return (
            isinstance(username, str)
            and len(username) <= 64
            and self.rate_limited((host, username.strip().casefold()), "classroom_login", CLASSROOM_LOGIN_LIMIT)
        )

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def secure_send(message):
            if message["type"] == "http.response.start":
                headers = MutableHeaders(scope=message)
                headers["X-Content-Type-Options"] = "nosniff"
                headers["Referrer-Policy"] = "no-referrer"
                headers["X-Frame-Options"] = "DENY"
                headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
                if scope["path"].startswith("/api/"):
                    headers["Cache-Control"] = "no-store"
                    headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
                if self.production:
                    headers["Strict-Transport-Security"] = "max-age=31536000"
            await send(message)

        async def reject(status, reason, group, headers=None):
            logger.warning("request_rejected group=%s status=%d", group, status)
            await JSONResponse({"detail": reason}, status, headers)(scope, receive, secure_send)

        if self.production and scope["scheme"] != "https":
            await reject(400, "HTTPS is required", "transport")
            return

        path = scope["path"]
        method = scope["method"]
        client = scope.get("client") or ("unknown", 0)
        classroom = self.classroom_client(client[0])

        async def serve(receiver):
            await self.app(scope, receiver, secure_send)

        async def forward(receiver):
            if self.production and path.startswith("/api/auth/"):
                if not await self.auth_slots.run(serve, receiver, classroom):
                    await reject(429, "Authentication is busy. Try again shortly.", "authentication",
                                 {"Retry-After": "2"})
            elif self.classroom_networks and method == "POST" and path.startswith("/api/puzzles/") and path.endswith("/code"):
                if not await self.console_slots.run(serve, receiver, classroom):
                    await reject(429, "The console is busy. Try again shortly.", "console",
                                 {"Retry-After": "2"})
            elif self.classroom_networks and path.startswith("/api/"):
                if not await self.gameplay_slots.run(serve, receiver, classroom):
                    await reject(429, "The game is busy. Try again shortly.", "gameplay",
                                 {"Retry-After": "2"})
            else:
                await serve(receiver)

        if self.production and (method == "POST" or path.startswith("/api/auth/google/")):
            group, limit = ("authentication", 20) if path.startswith("/api/auth/") else ("gameplay", 120)
            if classroom:
                limit = CLASSROOM_AUTH_LIMIT if group == "authentication" else CLASSROOM_GAMEPLAY_LIMIT
            if self.rate_limited(client[0], group, limit):
                await reject(429, "Too many requests. Try again shortly.", group, {"Retry-After": "60"})
                return

        if method != "POST":
            await forward(receive)
            return

        content_type = Headers(scope=scope).get("content-type", "").split(";")[0].strip().lower()
        body = bytearray()
        deadline = asyncio.get_running_loop().time() + 5
        while True:
            try:
                async with asyncio.timeout_at(deadline):
                    part = await receive()
            except TimeoutError:
                await reject(408, "Request body timed out", "body")
                return
            if part["type"] == "http.disconnect":
                return
            chunk = part.get("body", b"")
            if len(body) + len(chunk) > MAX_BODY:
                await reject(413, "Request body is too large", "body")
                return
            body.extend(chunk)
            if not part.get("more_body"):
                break

        if body and content_type != "application/json":
            await reject(415, "Use application/json", "body")
            return

        if classroom and path == "/api/auth/login" and self.classroom_login_limited(client[0], body):
            await reject(429, "Too many sign-in attempts for this username. Try again shortly.",
                         "authentication", {"Retry-After": "60"})
            return

        first_receive = True

        async def buffered_receive():
            nonlocal first_receive
            if first_receive:
                first_receive = False
                return {"type": "http.request", "body": bytes(body), "more_body": False}
            return await receive()

        await forward(buffered_receive)
