const python = "https://docs.python.org/3/";
const http = "https://www.rfc-editor.org/rfc/rfc9110.html";
const incident = "https://csrc.nist.gov/pubs/sp/800/61/r3/final";

export const topics = {
  binary: {
    title: "Binary encoding",
    explanation: "Binary is a way to represent numbers with bits. Each bit has a place value. A 1 includes that value, and a 0 skips it. To encode letters, both sides need to agree on how numbers map to letters.",
    fact: "Five bits can represent 32 distinct values, enough to number all 26 English letters.",
    example: "With weights 8, 4, 2, 1, the bits 0110 give 4 + 2 = 6. With A=1, that maps to F.",
    related: ["base64", "shift"],
    source: ["NIST ? Bit", "https://csrc.nist.gov/glossary/term/bit"],
  },
  phishing: {
    title: "Phishing and impersonation",
    explanation: "Phishing messages can imitate a trusted sender and ask recipients for sensitive information. Compare the complete sender domain against a trusted directory. A familiar name or a matching domain alone does not establish that a request is safe.",
    fact: "The address shown on a link and the destination it opens are two separate pieces of information.",
    example: "If campus.example is in the directory, campus-support.example is a different domain. A request to share a login code is a separate warning sign.",
    related: ["domains"],
    source: ["CISA ? Recognize and report phishing", "https://www.cisa.gov/secure-our-world/recognize-and-report-phishing"],
  },
  redirects: {
    title: "HTTP redirects",
    explanation: "An HTTP 302 response can point a client to a different URL through its Location header. That destination can redirect again. A 200 response means the request succeeded.",
    fact: "A redirect can keep an old bookmark useful when a page moves to a new address.",
    example: "GET /start ? 302 Location: /map\nGET /map ? 200\nThe second response ends the chain.",
    related: ["headers", "requests"],
    source: ["IETF ? HTTP semantics", http],
  },
  leastPrivilege: {
    title: "Least privilege",
    explanation: "Least privilege gives someone only the permissions needed to perform their task. Compare what each role can do with the actual task requirements.",
    fact: "An account created to run a daily backup can be scoped to the files it backs up.",
    example: "A person who only reads a schedule needs view access. A role that can also edit the schedule has an extra permission.",
    related: ["roles"],
    source: ["NIST ? Least privilege", "https://csrc.nist.gov/glossary/term/least_privilege"],
  },
  base64: {
    title: "Base64",
    explanation:
      "Base64 represents bytes using printable characters. Decoding reverses that representation. Anyone with the encoded value can decode it, so Base64 provides no secrecy.",
    fact: "Base64 uses four characters to represent three full bytes of input.",
    example: "Q0FU → CAT",
    related: ["functions", "tokens"],
    source: ["Python documentation · Base64", python + "library/base64.html"],
  },
  functions: {
    title: "Function calls and variables",
    explanation:
      "A function call passes an argument inside parentheses and evaluates to a result. A variable is a name for a value. The puzzle supplies a fresh input value for each test.",
    example:
      'decode64("Q0FU") → "CAT"\nIf sample holds "Q0FU", decode64(sample) also returns "CAT".',
    related: ["base64", "comparison"],
    source: [
      "Python tutorial · Defining functions",
      python + "tutorial/controlflow.html#defining-functions",
    ],
  },
  domains: {
    title: "Domain names",
    explanation:
      "A domain name consists of labels separated by dots. Domain names are case-insensitive. Extra labels or changed characters can make a name refer to a different place. In an email address, the part after @ is the domain.",
    example:
      "MAIL.example and mail.example match.\nmail.example and mail.example.test differ.",
    related: ["comparison", "headers"],
    source: [
      "IETF · Domain names and DNS",
      "https://www.rfc-editor.org/rfc/rfc1034.html#section-3.1",
    ],
  },
  comparison: {
    title: "String normalization and equality",
    explanation:
      "Normalization puts values in a consistent form before comparison. Python's == compares whole values and returns a Boolean, True or False. The domain puzzle console provides lower(text) to make a lowercase copy.",
    example: 'lower("BLUE") == "blue" → True\n"blue" == "blue.test" → False',
    related: ["domains", "conditions"],
    source: [
      "Python documentation · String methods",
      python + "library/stdtypes.html#str.lower",
    ],
  },
  headers: {
    title: "HTTP response headers",
    explanation:
      "An HTTP/1.1 response starts with a status line, followed by header fields and an optional body. Headers carry named metadata. In a header line, the colon separates the field name from its value.",
    example:
      "Content-Type: text/plain\nField name: Content-Type\nField value: text/plain",
    related: ["requests", "tokens"],
    source: [
      "MDN · HTTP messages",
      "https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Messages",
    ],
  },
  requests: {
    title: "Request logs and status codes",
    explanation:
      "An access log can record a timestamp, method, path, and response status. The method describes the requested operation, the path identifies the resource, and the status describes the result. A 200 means the request succeeded. A 401 means the request lacked valid authentication credentials. A health check is a request used to monitor service availability.",
    fact: "One page load can produce many log entries as the browser requests its images, styles, and other resources.",
    example: "09:15 GET /catalog 200\nMethod and path: GET /catalog",
    related: ["headers", "incidentResponse"],
    source: ["IETF · HTTP semantics", http],
  },
  shift: {
    title: "Caesar shift",
    explanation:
      "A Caesar cipher shifts every letter by the same number of positions. The alphabet wraps at its ends. To recover the original text, move each letter the same distance in the opposite direction.",
    fact: "With a 26-letter alphabet, there are only 25 nonzero shifts to try.",
    example: "Forward by 2: Y → A\nReverse that shift: A → Y",
    related: ["base64", "hashes"],
    source: [
      "GeeksforGeeks · Caesar cipher",
      "https://www.geeksforgeeks.org/ethical-hacking/caesar-cipher-in-cryptography/",
    ],
  },
  hashes: {
    title: "SHA-256 and file integrity",
    explanation:
      "SHA-256 maps bytes to a fixed-size digest. A hexadecimal representation displays that digest using digits 0–9 and letters a–f. Comparing digests helps detect file changes. Short matching fragments can narrow the candidates. A full trusted digest provides a stronger integrity check.",
    fact: "A SHA-256 digest takes 64 hexadecimal characters to display, whether the input is one byte or a whole file.",
    example: "SHA-256 of the UTF-8 text abc begins ba7816bf.",
    related: ["base64", "shift"],
    source: [
      "Python documentation · Hash algorithms",
      python + "library/hashlib.html",
    ],
  },
  conditions: {
    title: "Conditions and equality",
    explanation:
      "A condition is a test with a true or false result. Reading a conditional means identifying the comparison and then following the outcome that applies.",
    example:
      'If color == "blue", show the blue label. The condition is true when color contains "blue".',
    related: ["comparison", "roles"],
    source: [
      "Python tutorial · If statements",
      python + "tutorial/controlflow.html#if-statements",
    ],
  },
  roles: {
    title: "Roles and permissions",
    explanation:
      "Role-based access control assigns permissions to roles. A permission says which action a role may perform, sometimes under a condition such as a time window.",
    fact: "A person can keep the same account when changing teams while gaining a different set of permissions through their new role.",
    example:
      "Editor: publish = yes\nViewer: publish = no\nThe Editor role has publish permission.",
    related: ["conditions", "incidentResponse"],
    source: [
      "NIST · Role-based access control",
      "https://csrc.nist.gov/projects/role-based-access-control",
    ],
  },
  tokens: {
    title: "Strings and separators",
    explanation:
      "A string is an ordered sequence of characters. Concatenation joins strings in order. A separator is a character placed between values. Preserve each value's existing characters, including any internal punctuation.",
    example:
      'Joining "BLUE-7" and "ZONE-4" with one hyphen gives "BLUE-7-ZONE-4".',
    related: ["base64", "headers"],
    source: [
      "Python documentation · Text sequence type",
      python + "library/stdtypes.html#text-sequence-type-str",
    ],
  },
  incidentResponse: {
    title: "Incident containment and evidence",
    explanation:
      "Containment limits an incident's spread or impact. Preserving evidence keeps investigation material available. Reporting gets the observation to the person or team responsible for coordinating the response.",
    fact: "The moment someone notices an incident and the moment it began can be different. A timeline can record both.",
    example:
      "In a tabletop exercise, responders record what they observed and when, then share those facts through the incident reporting process.",
    related: ["requests", "roles"],
    source: ["NIST · Incident response recommendations", incident],
  },
};

export const guides = {
  "1:1:code": {
    topics: ["base64", "functions"],
  },
  "1:2:code": {
    topics: ["domains", "comparison"],
  },
  "1:1": {
    topics: ["binary"],
  },
  "1:2": {
    topics: ["phishing", "domains"],
  },
  "2:1": {
    topics: ["redirects", "headers"],
  },
  "2:2": {
    topics: ["requests"],
  },
  "3:1": {
    topics: ["shift"],
  },
  "3:2": {
    topics: ["hashes"],
  },
  "4:1": {
    topics: ["roles"],
  },
  "4:2": {
    topics: ["leastPrivilege", "roles"],
  },
  "5:1": {
    topics: ["shift", "redirects"],
  },
  "5:2": {
    topics: ["incidentResponse"],
  },
};
