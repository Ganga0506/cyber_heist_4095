// All player-facing narrative is here. Puzzle notes stay about concepts, not answers.
export const prologueScenes = [
  {
    signal: "03:12 · LAST PING",
    title: "The city went silent",
    lines: [
      "Every light is still on. Every screen still glows. But nothing answers.",
      "I'm Relay, the last courier on the route, and an hour ago the Silent City went dark.",
      "Its emergency archives are sealed inside the vault, and someone locked it from the inside. I can't get in, but you can. Solve the puzzles, crack the vault, and find out who did it.",
    ],
  },
  {
    signal: "03:13 · SIGNAL FOUND",
    title: "Follow the signal",
    lines: [
      "One scrambled message is still transmitting from the outskirts. It keeps repeating. I think it wants to be found.",
      "Start there. Each puzzle you clear earns coins. Finish a mission and the next district opens.",
    ],
  },
  {
    signal: "03:14 · ROUTE OPEN",
    title: "Your first assignment",
    lines: [
      "I'll brief you at every challenge. Run tests to see what your code really does, and spend coins in the hint shop when a puzzle offers one.",
      "The city has one rule left: nothing opens without proof. Ready?",
    ],
  },
];

export const missionStory = {
  1: {
    location: "The Outskirts",
    intro: [
      "A dead channel keeps repeating one note. I don't like how long it's been out there.",
      "Your job: decode the encoded note and compare message headers with a trusted directory. Encoding changes how text is written; checking headers helps us avoid a false reply route.",
    ],
    puzzles: {
      1: {
        note: "Encoding changes how text is written without using a secret key. Decode this note so I can read what the channel carried.",
        solved: "The channel has words again. Keep that note close.",
      },
      2: {
        note: "A message header names where a message claims to come from. Compare both domains with the trusted directory and tell me whether the reply route belongs.",
        solved: "That reply route has a name now. I won't trust a familiar look alone.",
      },
    },
    completion: "The edge repeater is awake. I can hear the gatehouse answering.",
  },
  2: {
    location: "The Gatehouse",
    intro: [
      "The gate is busy, but its two logs tell different halves of each trip.",
      "Your job: match HTTP requests to routes and match the gateway log to the log from the service behind it. HTTP carries requests between systems; the logs show where each signal actually went.",
    ],
    puzzles: {
      1: {
        note: "HTTP is the way a client asks a service for something. Follow this request through the gate so I know which service answered it.",
        solved: "I can see where that request landed.",
      },
      2: {
        note: "A request ID links records from the same trip. Rebuild the successful vault request's trail through both logs.",
        solved: "One clean trail through the noise. We're through.",
      },
    },
    completion: "The gatehouse has a clean trail. I'm taking us into the cipher vaults.",
  },
  3: {
    location: "The Cipher Vaults",
    intro: [
      "The vault shelves are labeled, but the labels won't hold still.",
      "Your job: undo a cipher to recover a label, then check a manifest fingerprint. Ciphers scramble text; fingerprints help us tell whether a record matches the one we trust.",
    ],
    puzzles: {
      1: {
        note: "A cipher changes readable letters into a scrambled form. Recover this label so I can name what the vault holds.",
        solved: "The label's back in the open.",
      },
      2: {
        note: "A fingerprint is a short mark used to compare records. Check this manifest against the trusted reference before I rely on it.",
        solved: "The record holds up. I'll carry it forward.",
      },
    },
    completion: "The cipher vaults gave up a trusted record. Core Station is on my route.",
  },
  4: {
    location: "Core Station",
    intro: [
      "Core Station keeps granting access. I want to know who the rules let through.",
      "Your job: read a binary permission mask and check an export policy. Permission bits show what an account may do; checking them keeps the wrong account out.",
    ],
    puzzles: {
      1: {
        note: "A permission mask stores what an account may do as ones and zeros. Read it to find the auditor the rule allows, then decode that record's tag.",
        solved: "Those permissions point to one record.",
      },
      2: {
        note: "A policy is a rule about who may do what. Check the role and permission flags together before this export path opens.",
        solved: "The export rule holds. The vault can wait one more breath.",
      },
    },
    completion: "The access trail is clear. Only the vault door is left, and WARDEN, the city's own security system, is guarding it.",
  },
  5: {
    location: "The Vault",
    intro: [
      "Whoever broke in left a message on the door: 'Prove you belong.'",
      "Your job: match earlier evidence to the vault manifest and verify the response timeline. Comparing records tells us whether the vault's story matches what happened.",
    ],
    puzzles: {
      1: {
        note: "A manifest lists what the vault expects to find. Compare it with the evidence we carried from the outskirts and gatehouse; I need a consistent archive record.",
        solved: "The evidence agrees with the manifest. One last check.",
      },
      2: {
        note: "A response timeline records the order of actions after an incident. Check its stages and reporting record before I trust what the vault claims happened.",
        solved: "The timeline is intact. Open it.",
      },
    },
    completion: "The vault opens. WARDEN's incident log fills the dead channel. The message on the door was WARDEN's, not a thief's. The city sealed itself after a stale courier key tried to get in. That key came from my route. There was no heist. There was no hacker. Just me, a key I forgot to retire, and a city that trusts nothing. Good thing I brought someone who can read the logs.",
  },
};
