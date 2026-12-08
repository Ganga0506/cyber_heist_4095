const python = "https://docs.python.org/3/";
const http = "https://www.rfc-editor.org/rfc/rfc9110.html";
const incident = "https://csrc.nist.gov/pubs/sp/800/61/r3/final";

export const topics = {
  phishing: {
    title: "From and Reply-To",
    explanation:
      "A message can display one sender while directing replies to another address. Compare both domains independently with a trusted directory before treating the message as verified.",
    example: "Directory: mail.example\nFrom: MAIL.example\nReply-To: mail.example.test\nThe reply destination fails the domain check.",
    source: ["IETF email message format", "https://www.rfc-editor.org/rfc/rfc5322.html#section-3.6.2"],
  },
  binary: {
    title: "Binary place values and permission flags",
    explanation:
      "When reading a binary number, add the place values of the bits set to 1. In a permission mask, each position represents a separate permission and the briefing defines their order.",
    example: "Binary 0110 = 4 + 2 = 6.\nWith flags ordered edit, read, share, archive, 0110 grants read and share.",
    source: ["Python documentation on binary representation", python + "library/functions.html#bin"],
  },
  base64: {
    title: "Base64",
    explanation:
      "Base64 represents bytes using printable characters. Decoding reverses that representation. Anyone with the encoded value can decode it, so Base64 provides no secrecy.",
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
      "Normalization puts values in a consistent form before comparison. Python's == compares whole values and returns a Boolean, True or False. In the coding lesson, lower(text) makes a lowercase copy before comparing domains.",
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
      "An access log can record a timestamp, method, path, and response status. The method describes the requested operation, the path identifies the resource, and the status describes the result. A 200 means the request succeeded. A health check is a request used to monitor service availability.",
    example: "09:15 GET /catalog 200\nMethod and path: GET /catalog",
    related: ["headers", "incidentResponse"],
    source: ["IETF · HTTP semantics", http],
  },
  shift: {
    title: "Caesar shift",
    explanation:
      "A Caesar cipher shifts every letter by the same number of positions. The alphabet wraps at its ends. To recover the original text, move each letter the same distance in the opposite direction.",
    example: "Forward by 2: Y → A\nReverse that shift: A → Y",
    related: ["base64", "hashes"],
    source: [
      "GeeksforGeeks · Caesar cipher",
      "https://www.geeksforgeeks.org/ethical-hacking/caesar-cipher-in-cryptography/",
    ],
  },
  hashes: {
    title: "SHA-256 and digest prefixes",
    explanation:
      "SHA-256 maps bytes to a fixed-size digest. A hexadecimal representation displays that digest using digits 0–9 and letters a–f. The prefix is its opening characters. A match on a short prefix alone can occur for different inputs.",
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
    example:
      "In a tabletop exercise, responders record what they observed and when, then share those facts through the incident reporting process.",
    related: ["requests", "roles"],
    source: ["NIST · Incident response recommendations", incident],
  },
};

export const guides = {
  "1:1": {
    topics: ["base64"],
    steps: [
      "Find the encoded string in the briefing.",
      "Decode it and submit the resulting text in the requested format.",
    ],
  },
  "1:2": {
    topics: ["phishing", "domains"],
    steps: [
      "Find the sender and reply destinations in the fictional message.",
      "Compare their domains with the trusted entry in the directory.",
    ],
  },
  "1:1:code": {
    topics: ["base64", "functions"],
    steps: [
      "Run the starter to see how the test runner reports the expected and actual values.",
      "Identify the input variable in the objective and use it as the argument to the decoder.",
      "Run the tests again and submit once the expression handles each input.",
    ],
  },
  "1:2:code": {
    topics: ["phishing", "domains", "comparison"],
    steps: [
      "Find the From, Reply-To, and directory domains in each test input.",
      "Normalize both sides of each comparison to lowercase.",
      "Combine both comparisons with and. Check that a mismatch in either header returns False.",
    ],
  },
  "2:1": {
    topics: ["requests", "headers"],
    steps: [
      "Match both the HTTP method and path to select the upstream service.",
      "Find the gateway request ID and use it to locate the upstream record.",
      "Confirm the service matches the route, then assemble the key using the scope and both header values.",
    ],
  },
  "2:2": {
    topics: ["requests", "headers"],
    steps: [
      "Filter upstream records by service and status.",
      "Find the same request ID in the gateway log and check that its route points to that service.",
      "Assemble the trace reference from the request ID, gateway span, and upstream receipt.",
    ],
  },
  "3:1": {
    topics: ["shift", "binary"],
    steps: [
      "Add the place values of the binary digits set to 1.",
      "Shift each letter backward by that total, wrapping around the alphabet as needed.",
      "Reverse the resulting text to undo the first encoding step.",
    ],
  },
  "3:2:code": {
    topics: ["hashes", "comparison"],
    steps: [
      "Normalize the trusted prefix once and store it in a variable.",
      "Extract and normalize each digest prefix, then require both to match the trusted reference.",
    ],
  },
  "4:1": {
    topics: ["binary", "roles"],
    steps: [
      "Label each bit position with the permission named in the briefing.",
      "Compare each auditor's mask with the required and forbidden permissions.",
      "Decode the matching tag by adding the place values in each four-bit group.",
    ],
  },
  "4:2:code": {
    topics: ["roles", "conditions"],
    steps: [
      "Check that the account is active and both permission bits are set.",
      "Group the two eligible roles with or. Only the analyst branch needs approval.",
    ],
  },
  "5:1": {
    topics: ["tokens", "base64", "headers"],
    steps: [
      "Collect the decoded note and the key from the matching upstream response.",
      "Use the last segment of each clue to identify the bay.",
      "Assemble the bay and both full clues in the requested order.",
    ],
  },
  "5:2:code": {
    topics: ["incidentResponse", "conditions"],
    steps: [
      "Build one middle-stage check for each value of evidence_required.",
      "Combine those checks with or, then require the shared first and last stages and the reporting flag.",
    ],
  },
};
