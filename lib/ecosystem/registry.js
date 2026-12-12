/** Client-safe, owner-approved supplementary classifications. Never severity or industry standards. */
import { ECOSYSTEM_IDS } from './ids'
export const ECOSYSTEM_GROUPS = Object.freeze({ threats:'Threats', vulnerabilities:'Vulnerabilities', mitigation:'Mitigation', defence:'Defence' })
export const SPECIMENS = Object.freeze([
  {
    "id": "anglerfish",
    "name": "Anglerfish",
    "category": "Phishing",
    "group": "threats",
    "naturalBehaviour": "Many deep-sea anglerfish use a luminous lure to attract prey.",
    "metaphor": "A convincing lure can invite a person to trust a deceptive request.",
    "description": "Folded violet polygon illustration of a anglerfish, with lime accents. NEON metaphor: phishing.",
    "asset": "/ecosystem/anglerfish.svg",
    "compactAsset": "/ecosystem/compact/anglerfish.svg",
    "monochromeAsset": "/ecosystem/monochrome/anglerfish.svg",
    "scenarios": [
      "A harmless training message asks for an urgent payment change."
    ],
    "guidance": "Verify the request through a known independent channel; report the message.",
    "concepts": [
      "social engineering",
      "message verification"
    ],
    "provenance": "Owner-supplied original; preserved unchanged",
    "classificationVersion": 1
  },
  {
    "id": "tiger",
    "name": "Tiger",
    "category": "Privilege misuse",
    "group": "threats",
    "naturalBehaviour": "Tigers are solitary predators that use concealment and opportunity when hunting.",
    "metaphor": "An opportunity for misuse grows when an account holds excessive authority.",
    "description": "Folded violet polygon illustration of a tiger, with lime accents. NEON metaphor: privilege misuse.",
    "asset": "/ecosystem/tiger.svg",
    "compactAsset": "/ecosystem/compact/tiger.svg",
    "monochromeAsset": "/ecosystem/monochrome/tiger.svg",
    "scenarios": [
      "A synthetic reviewer account attempts to edit a record outside its role."
    ],
    "guidance": "Check server-side permission decisions and remove unnecessary grants.",
    "concepts": [
      "authorisation",
      "privilege review"
    ],
    "provenance": "Owner-supplied original; preserved unchanged",
    "classificationVersion": 1
  },
  {
    "id": "octopus",
    "name": "Octopus",
    "category": "Lateral movement",
    "group": "threats",
    "naturalBehaviour": "An octopus explores its surroundings with multiple highly mobile arms.",
    "metaphor": "Compromise can reach across several connected systems.",
    "description": "Folded violet polygon illustration of a octopus, with lime accents. NEON metaphor: lateral movement.",
    "asset": "/ecosystem/octopus.svg",
    "compactAsset": "/ecosystem/compact/octopus.svg",
    "monochromeAsset": "/ecosystem/monochrome/octopus.svg",
    "scenarios": [
      "A simulated workstation incident attempts to reach an unrelated service."
    ],
    "guidance": "Test segmentation and investigate unexpected east-west connections.",
    "concepts": [
      "segmentation",
      "incident containment"
    ],
    "provenance": "Owner-supplied original; preserved unchanged",
    "classificationVersion": 1
  },
  {
    "id": "chameleon",
    "name": "Chameleon",
    "category": "Masquerading",
    "group": "threats",
    "naturalBehaviour": "Chameleons change colour for signalling and temperature regulation as well as concealment.",
    "metaphor": "A familiar appearance can conceal an untrusted identity or executable.",
    "description": "Folded violet polygon illustration of a chameleon, with lime accents. NEON metaphor: masquerading.",
    "asset": "/ecosystem/chameleon.svg",
    "compactAsset": "/ecosystem/compact/chameleon.svg",
    "monochromeAsset": "/ecosystem/monochrome/chameleon.svg",
    "scenarios": [
      "A harmless test file imitates an approved tool name."
    ],
    "guidance": "Verify provenance, signatures and execution paths rather than appearance.",
    "concepts": [
      "identity",
      "software provenance"
    ],
    "provenance": "Original NEON polygon illustration authored 2026-12-12",
    "classificationVersion": 1
  },
  {
    "id": "spider",
    "name": "Spider",
    "category": "Malicious web content",
    "group": "threats",
    "naturalBehaviour": "Spiders use silk for many purposes; some build webs that intercept prey.",
    "metaphor": "A web page can act as a delivery surface for a deceptive interaction.",
    "description": "Folded violet polygon illustration of a spider, with lime accents. NEON metaphor: malicious web content.",
    "asset": "/ecosystem/spider.svg",
    "compactAsset": "/ecosystem/compact/spider.svg",
    "monochromeAsset": "/ecosystem/monochrome/spider.svg",
    "scenarios": [
      "A local training page presents an untrusted download."
    ],
    "guidance": "Validate destinations and content; keep browser and content controls effective.",
    "concepts": [
      "web security",
      "content integrity"
    ],
    "provenance": "Original NEON polygon illustration authored 2026-12-12",
    "classificationVersion": 1
  },
  {
    "id": "mosquito",
    "name": "Mosquito",
    "category": "Resource exhaustion",
    "group": "threats",
    "naturalBehaviour": "Blood-feeding female mosquitoes take small meals from hosts.",
    "metaphor": "Many small requests can cumulatively exhaust a constrained resource.",
    "description": "Folded violet polygon illustration of a mosquito, with lime accents. NEON metaphor: resource exhaustion.",
    "asset": "/ecosystem/mosquito.svg",
    "compactAsset": "/ecosystem/compact/mosquito.svg",
    "monochromeAsset": "/ecosystem/monochrome/mosquito.svg",
    "scenarios": [
      "A bounded local fixture checks repeated requests against an operation limit."
    ],
    "guidance": "Bound work, enforce scoped limits and verify safe dependency failure.",
    "concepts": [
      "availability",
      "rate limiting"
    ],
    "provenance": "Original NEON polygon illustration authored 2026-12-12",
    "classificationVersion": 1
  },
  {
    "id": "parasitic-wasp",
    "name": "Parasitic wasp",
    "category": "Supply-chain compromise",
    "group": "threats",
    "naturalBehaviour": "Many parasitoid wasps develop in or on another insect host.",
    "metaphor": "A trusted delivery path can carry an unexpected dependency or payload.",
    "description": "Folded violet polygon illustration of a parasitic wasp, with lime accents. NEON metaphor: supply-chain compromise.",
    "asset": "/ecosystem/parasitic-wasp.svg",
    "compactAsset": "/ecosystem/compact/parasitic-wasp.svg",
    "monochromeAsset": "/ecosystem/monochrome/parasitic-wasp.svg",
    "scenarios": [
      "A synthetic dependency change introduces an unapproved installation step."
    ],
    "guidance": "Review lockfile changes, provenance and least-privilege build environments.",
    "concepts": [
      "dependency integrity",
      "build security"
    ],
    "provenance": "Original NEON polygon illustration authored 2026-12-12",
    "classificationVersion": 1
  },
  {
    "id": "cuckoo",
    "name": "Cuckoo",
    "category": "Unverified identity",
    "group": "vulnerabilities",
    "naturalBehaviour": "Some cuckoo species lay eggs in other birds’ nests.",
    "metaphor": "A familiar label is accepted without independent identity verification.",
    "description": "Folded violet polygon illustration of a cuckoo, with lime accents. NEON metaphor: unverified identity.",
    "asset": "/ecosystem/cuckoo.svg",
    "compactAsset": "/ecosystem/compact/cuckoo.svg",
    "monochromeAsset": "/ecosystem/monochrome/cuckoo.svg",
    "scenarios": [
      "A training workflow trusts a display name as proof of identity."
    ],
    "guidance": "Verify the underlying identity using a trusted channel and policy.",
    "concepts": [
      "authentication",
      "identity assurance"
    ],
    "provenance": "Owner-supplied original; preserved unchanged",
    "classificationVersion": 1
  },
  {
    "id": "crab",
    "name": "Hermit crab",
    "category": "Stale permissions",
    "group": "vulnerabilities",
    "naturalBehaviour": "Hermit crabs occupy and replace shells made by other animals.",
    "metaphor": "A grant remains after the task or role that justified it has ended.",
    "description": "Folded violet polygon illustration of a hermit crab, with lime accents. NEON metaphor: stale permissions.",
    "asset": "/ecosystem/crab.svg",
    "compactAsset": "/ecosystem/compact/crab.svg",
    "monochromeAsset": "/ecosystem/monochrome/crab.svg",
    "scenarios": [
      "An editing permission persists after an account moves to review-only duties."
    ],
    "guidance": "Revoke obsolete grants and retest active authorisation state.",
    "concepts": [
      "permission lifecycle",
      "access review"
    ],
    "provenance": "Owner-supplied original; preserved unchanged",
    "classificationVersion": 1
  },
  {
    "id": "ant",
    "name": "Ant",
    "category": "Unrestricted connectivity",
    "group": "vulnerabilities",
    "naturalBehaviour": "Ant trails connect food sources and colony activity.",
    "metaphor": "Unnecessary paths connect systems that have no business need to communicate.",
    "description": "Folded violet polygon illustration of a ant, with lime accents. NEON metaphor: unrestricted connectivity.",
    "asset": "/ecosystem/ant.svg",
    "compactAsset": "/ecosystem/compact/ant.svg",
    "monochromeAsset": "/ecosystem/monochrome/ant.svg",
    "scenarios": [
      "A synthetic workstation can contact a restricted test service."
    ],
    "guidance": "Deny unnecessary paths while verifying required communication still works.",
    "concepts": [
      "network policy",
      "segmentation"
    ],
    "provenance": "Owner-supplied original; preserved unchanged",
    "classificationVersion": 1
  },
  {
    "id": "penguin",
    "name": "Penguin",
    "category": "Configuration weaknesses",
    "group": "vulnerabilities",
    "naturalBehaviour": "Penguins depend on adaptations suited to demanding environments.",
    "metaphor": "A system becomes exposed when its configuration is unsuitable for its environment.",
    "description": "Folded violet polygon illustration of a penguin, with lime accents. NEON metaphor: configuration weaknesses.",
    "asset": "/ecosystem/penguin.svg",
    "compactAsset": "/ecosystem/compact/penguin.svg",
    "monochromeAsset": "/ecosystem/monochrome/penguin.svg",
    "scenarios": [
      "An isolated deployment retains an unnecessary default setting."
    ],
    "guidance": "Compare effective configuration with an approved baseline and retest changes.",
    "concepts": [
      "secure configuration",
      "baseline review"
    ],
    "provenance": "Original NEON polygon illustration authored 2026-12-12",
    "classificationVersion": 1
  },
  {
    "id": "bee",
    "name": "Honeybee",
    "category": "Independent verification",
    "group": "mitigation",
    "naturalBehaviour": "Honeybees communicate information about resources within a colony.",
    "metaphor": "A separate trusted signal helps verify a potentially deceptive request.",
    "description": "Folded violet polygon illustration of a honeybee, with lime accents. NEON metaphor: independent verification.",
    "asset": "/ecosystem/bee.svg",
    "compactAsset": "/ecosystem/compact/bee.svg",
    "monochromeAsset": "/ecosystem/monochrome/bee.svg",
    "scenarios": [
      "A payment-change training request is paused for a known-contact callback."
    ],
    "guidance": "Use a pre-established channel, not contact details supplied in the suspect message.",
    "concepts": [
      "out-of-band verification",
      "fraud prevention"
    ],
    "provenance": "Owner-supplied original; preserved unchanged",
    "classificationVersion": 1
  },
  {
    "id": "shrimp",
    "name": "Cleaner shrimp",
    "category": "Access revocation",
    "group": "mitigation",
    "naturalBehaviour": "Cleaner shrimp remove parasites and other material from client animals.",
    "metaphor": "Remove the specific access that no longer belongs.",
    "description": "Folded violet polygon illustration of a cleaner shrimp, with lime accents. NEON metaphor: access revocation.",
    "asset": "/ecosystem/shrimp.svg",
    "compactAsset": "/ecosystem/compact/shrimp.svg",
    "monochromeAsset": "/ecosystem/monochrome/shrimp.svg",
    "scenarios": [
      "An obsolete editing grant is removed from a synthetic reviewer."
    ],
    "guidance": "Retest denial and verify legitimate roles retain required access.",
    "concepts": [
      "revocation",
      "session invalidation"
    ],
    "provenance": "Owner-supplied original; preserved unchanged",
    "classificationVersion": 1
  },
  {
    "id": "beaver",
    "name": "Beaver",
    "category": "Network containment",
    "group": "mitigation",
    "naturalBehaviour": "Beavers build dams that alter the flow of water.",
    "metaphor": "A containment boundary limits the spread of an incident.",
    "description": "Folded violet polygon illustration of a beaver, with lime accents. NEON metaphor: network containment.",
    "asset": "/ecosystem/beaver.svg",
    "compactAsset": "/ecosystem/compact/beaver.svg",
    "monochromeAsset": "/ecosystem/monochrome/beaver.svg",
    "scenarios": [
      "An approved exercise isolates an affected test host."
    ],
    "guidance": "Preserve investigation access and verify both blocked and permitted paths.",
    "concepts": [
      "containment",
      "response planning"
    ],
    "provenance": "Owner-supplied original; preserved unchanged",
    "classificationVersion": 1
  },
  {
    "id": "gecko",
    "name": "Gecko",
    "category": "System recovery and resilience",
    "group": "mitigation",
    "naturalBehaviour": "Many geckos can shed a tail and regenerate one after a threat.",
    "metaphor": "Recovery restores useful function after a controlled failure.",
    "description": "Folded violet polygon illustration of a gecko, with lime accents. NEON metaphor: system recovery and resilience.",
    "asset": "/ecosystem/gecko.svg",
    "compactAsset": "/ecosystem/compact/gecko.svg",
    "monochromeAsset": "/ecosystem/monochrome/gecko.svg",
    "scenarios": [
      "A disposable service is restored after a simulated dependency outage."
    ],
    "guidance": "Test restoration, integrity and safe recovery without weakening security.",
    "concepts": [
      "resilience",
      "recovery testing"
    ],
    "provenance": "Original NEON polygon illustration authored 2026-12-12",
    "classificationVersion": 1
  },
  {
    "id": "raven",
    "name": "Raven",
    "category": "Threat reporting",
    "group": "defence",
    "naturalBehaviour": "Ravens use varied calls in social communication, including alarm contexts.",
    "metaphor": "A clear reporting channel makes a recognised threat actionable.",
    "description": "Folded violet polygon illustration of a raven, with lime accents. NEON metaphor: threat reporting.",
    "asset": "/ecosystem/raven.svg",
    "compactAsset": "/ecosystem/compact/raven.svg",
    "monochromeAsset": "/ecosystem/monochrome/raven.svg",
    "scenarios": [
      "A suspicious training message is routed to an assigned reviewer."
    ],
    "guidance": "Confirm the report arrives, is reviewed and produces a proportionate response.",
    "concepts": [
      "security reporting",
      "awareness"
    ],
    "provenance": "Owner-supplied original; preserved unchanged",
    "classificationVersion": 1
  },
  {
    "id": "bison",
    "name": "Wild bison",
    "category": "Least privilege",
    "group": "defence",
    "naturalBehaviour": "Bison live in groups and can use collective defensive behaviour.",
    "metaphor": "Limit sensitive actions to the identities that need them.",
    "description": "Folded violet polygon illustration of a wild bison, with lime accents. NEON metaphor: least privilege.",
    "asset": "/ecosystem/bison.svg",
    "compactAsset": "/ecosystem/compact/bison.svg",
    "monochromeAsset": "/ecosystem/monochrome/bison.svg",
    "scenarios": [
      "A reviewer may read while an authorised editor may modify a test record."
    ],
    "guidance": "Check each request, deny by default and periodically review effective grants.",
    "concepts": [
      "least privilege",
      "authorisation"
    ],
    "provenance": "Owner-supplied original; preserved unchanged",
    "classificationVersion": 1
  },
  {
    "id": "owl",
    "name": "Owl",
    "category": "Network monitoring",
    "group": "defence",
    "naturalBehaviour": "Many owls locate prey using sensitive hearing and vision.",
    "metaphor": "Monitoring makes otherwise subtle network activity visible.",
    "description": "Folded violet polygon illustration of a owl, with lime accents. NEON metaphor: network monitoring.",
    "asset": "/ecosystem/owl.svg",
    "compactAsset": "/ecosystem/compact/owl.svg",
    "monochromeAsset": "/ecosystem/monochrome/owl.svg",
    "scenarios": [
      "Synthetic flow records trigger review for an unexpected connection."
    ],
    "guidance": "Validate collection coverage and review alerts against approved policy.",
    "concepts": [
      "network visibility",
      "detection"
    ],
    "provenance": "Owner-supplied original; preserved unchanged",
    "classificationVersion": 1
  },
  {
    "id": "pangolin",
    "name": "Pangolin",
    "category": "Endpoint hardening",
    "group": "defence",
    "naturalBehaviour": "Pangolins have overlapping keratin scales and can curl defensively.",
    "metaphor": "Layered endpoint controls reduce exposure without promising invulnerability.",
    "description": "Folded violet polygon illustration of a pangolin, with lime accents. NEON metaphor: endpoint hardening.",
    "asset": "/ecosystem/pangolin.svg",
    "compactAsset": "/ecosystem/compact/pangolin.svg",
    "monochromeAsset": "/ecosystem/monochrome/pangolin.svg",
    "scenarios": [
      "A test endpoint is checked against an approved hardening baseline."
    ],
    "guidance": "Verify patching, execution policy and least-privilege settings in practice.",
    "concepts": [
      "endpoint protection",
      "hardening"
    ],
    "provenance": "Original NEON polygon illustration authored 2026-12-12",
    "classificationVersion": 1
  },
  {
    "id": "elephant",
    "name": "Elephant",
    "category": "Backup and recovery",
    "group": "defence",
    "naturalBehaviour": "Elephants retain learned information and social knowledge over long periods.",
    "metaphor": "Recoverable records preserve continuity when primary systems fail.",
    "description": "Folded violet polygon illustration of a elephant, with lime accents. NEON metaphor: backup and recovery.",
    "asset": "/ecosystem/elephant.svg",
    "compactAsset": "/ecosystem/compact/elephant.svg",
    "monochromeAsset": "/ecosystem/monochrome/elephant.svg",
    "scenarios": [
      "Synthetic records are backed up and restored into an isolated database."
    ],
    "guidance": "Verify restore integrity, access restrictions and recovery prerequisites.",
    "concepts": [
      "backup",
      "restoration"
    ],
    "provenance": "Original NEON polygon illustration authored 2026-12-12",
    "classificationVersion": 1
  },
  {
    "id": "dolphin",
    "name": "Dolphin",
    "category": "Security coordination",
    "group": "defence",
    "naturalBehaviour": "Dolphins communicate and can coordinate activity within groups.",
    "metaphor": "Response depends on clear responsibilities and shared context.",
    "description": "Folded violet polygon illustration of a dolphin, with lime accents. NEON metaphor: security coordination.",
    "asset": "/ecosystem/dolphin.svg",
    "compactAsset": "/ecosystem/compact/dolphin.svg",
    "monochromeAsset": "/ecosystem/monochrome/dolphin.svg",
    "scenarios": [
      "A tabletop exercise hands a synthetic incident between defined roles."
    ],
    "guidance": "Verify escalation paths, decision ownership and communication channels.",
    "concepts": [
      "incident coordination",
      "response roles"
    ],
    "provenance": "Original NEON polygon illustration authored 2026-12-12",
    "classificationVersion": 1
  },
  {
    "id": "meerkat",
    "name": "Meerkat",
    "category": "Early warning",
    "group": "defence",
    "naturalBehaviour": "Meerkats use sentinel behaviour and alarm calls in their groups.",
    "metaphor": "Early signals enable timely review before a problem spreads.",
    "description": "Folded violet polygon illustration of a meerkat, with lime accents. NEON metaphor: early warning.",
    "asset": "/ecosystem/meerkat.svg",
    "compactAsset": "/ecosystem/compact/meerkat.svg",
    "monochromeAsset": "/ecosystem/monochrome/meerkat.svg",
    "scenarios": [
      "A controlled change produces a test alert for an assigned responder."
    ],
    "guidance": "Measure actionable coverage and verify the alert reaches a responsible person.",
    "concepts": [
      "alerting",
      "early detection"
    ],
    "provenance": "Original NEON polygon illustration authored 2026-12-12",
    "classificationVersion": 1
  },
  {
    "id": "eagle",
    "name": "Eagle",
    "category": "Threat intelligence",
    "group": "defence",
    "naturalBehaviour": "Eagles have keen vision adapted to observing their surroundings.",
    "metaphor": "Broader context helps assess a threat, with confidence and limitations stated.",
    "description": "Folded violet polygon illustration of a eagle, with lime accents. NEON metaphor: threat intelligence.",
    "asset": "/ecosystem/eagle.svg",
    "compactAsset": "/ecosystem/compact/eagle.svg",
    "monochromeAsset": "/ecosystem/monochrome/eagle.svg",
    "scenarios": [
      "A synthetic intelligence note separates observations from analytical hypotheses."
    ],
    "guidance": "Record sources, confidence, uncertainty and relevance before acting.",
    "concepts": [
      "intelligence analysis",
      "source evaluation"
    ],
    "provenance": "Original NEON polygon illustration authored 2026-12-12",
    "classificationVersion": 1
  },
  {
    "id": "turtle",
    "name": "Turtle",
    "category": "Data protection",
    "group": "defence",
    "naturalBehaviour": "A turtle’s shell provides structural protection around its body.",
    "metaphor": "Data needs layered protection across access, storage and transmission.",
    "description": "Folded violet polygon illustration of a turtle, with lime accents. NEON metaphor: data protection.",
    "asset": "/ecosystem/turtle.svg",
    "compactAsset": "/ecosystem/compact/turtle.svg",
    "monochromeAsset": "/ecosystem/monochrome/turtle.svg",
    "scenarios": [
      "Synthetic sensitive records are checked for least-privilege access and safe delivery."
    ],
    "guidance": "Verify encryption, access control and handling rules rather than relying on a label.",
    "concepts": [
      "data security",
      "confidentiality"
    ],
    "provenance": "Original NEON polygon illustration authored 2026-12-12",
    "classificationVersion": 1
  }
].map(item => Object.freeze({...item, scenarios:Object.freeze(item.scenarios), concepts:Object.freeze(item.concepts)})))
const byId = new Map(SPECIMENS.map(item => [item.id,item]))
if (SPECIMENS.length !== ECOSYSTEM_IDS.length || ECOSYSTEM_IDS.some(id => !byId.has(id))) throw new Error('Ecosystem registry identifiers disagree')
export function specimen(id) { return typeof id==='string' ? byId.get(id) : undefined }
export function selectedSpecimens(ids) { return Array.isArray(ids) ? [...new Set(ids)].map(specimen).filter(Boolean).slice(0,6) : [] }
export const SCENARIOS = Object.freeze([
  {
    "name": "Impersonation",
    "check": "Send a harmless training message. Confirm that the payment change stays on hold and the reviewer receives the report.",
    "steps": [
      {
        "id": "anglerfish",
        "animal": "Anglerfish",
        "category": "Phishing",
        "nature": "A bright lure draws prey close. A convincing message can draw a reader towards a false request.",
        "example": "A message asks finance to change a payment destination immediately.",
        "role": "Threat"
      },
      {
        "id": "cuckoo",
        "animal": "Cuckoo",
        "category": "Unverified identity",
        "nature": "A cuckoo egg can pass for a host’s own egg. A familiar display name can receive the same misplaced trust.",
        "example": "The process accepts the sender’s name as proof of identity.",
        "role": "Vulnerability"
      },
      {
        "id": "bee",
        "animal": "Honeybee",
        "category": "Independent verification",
        "nature": "A hive relies on signals shared between workers. Use a second trusted channel to check a request.",
        "example": "Pause the change and call a known contact using a number from the existing directory.",
        "role": "Mitigation"
      },
      {
        "id": "raven",
        "animal": "Raven",
        "category": "Threat reporting",
        "nature": "A warning call alerts the flock. A reporting channel gives others a chance to recognise the same lure.",
        "example": "Route suspicious messages to an assigned reviewer and circulate confirmed warnings.",
        "role": "Defence"
      }
    ]
  },
  {
    "name": "Access control",
    "check": "In a test environment, confirm that a reviewer can read but cannot edit. Verify that an authorised editor still can.",
    "steps": [
      {
        "id": "tiger",
        "animal": "Tiger",
        "category": "Privilege misuse",
        "nature": "A tiger acts when an opportunity opens. Excess authority gives an account room to act outside its intended role.",
        "example": "A reviewer changes a record that should be read-only.",
        "role": "Threat"
      },
      {
        "id": "crab",
        "animal": "Hermit crab",
        "category": "Stale permissions",
        "nature": "A shell can outlast its original owner. An old grant can outlast the task that justified it.",
        "example": "An editing grant remains after the account moves to a review role.",
        "role": "Vulnerability"
      },
      {
        "id": "shrimp",
        "animal": "Cleaner shrimp",
        "category": "Access revocation",
        "nature": "Cleaner shrimp remove parasites. Revocation removes the specific grants that no longer belong.",
        "example": "Withdraw the obsolete grant and refresh affected authorisation state.",
        "role": "Mitigation"
      },
      {
        "id": "bison",
        "animal": "Wild bison",
        "category": "Least privilege",
        "nature": "A herd protects its vulnerable centre. Restrict sensitive changes to roles that need them.",
        "example": "Deny changes by default, check each request and review grants whenever roles change.",
        "role": "Defence"
      }
    ]
  },
  {
    "name": "Network boundaries",
    "check": "Use synthetic flow records to confirm an unexpected connection triggers review. Verify the boundary denies unapproved traffic and permits required traffic.",
    "steps": [
      {
        "id": "octopus",
        "animal": "Octopus",
        "category": "Lateral movement",
        "nature": "Many arms reach beyond one location. A compromise can extend from one system to another.",
        "example": "A simulated incident on one workstation affects an unrelated service.",
        "role": "Threat"
      },
      {
        "id": "ant",
        "animal": "Ant",
        "category": "Unrestricted connectivity",
        "nature": "Trails link the colony. Unnecessary connections can link systems that have no reason to communicate.",
        "example": "The workstation group can reach a restricted service without a business need.",
        "role": "Vulnerability"
      },
      {
        "id": "beaver",
        "animal": "Beaver",
        "category": "Network containment",
        "nature": "A dam interrupts a flow. A containment boundary limits the spread of an incident.",
        "example": "Use the approved response plan to isolate affected systems while preserving investigation access.",
        "role": "Mitigation"
      },
      {
        "id": "owl",
        "animal": "Owl",
        "category": "Network monitoring",
        "nature": "An owl notices faint movement. Monitoring makes unusual connections visible across network boundaries.",
        "example": "Maintain segmented zones and review unexpected traffic between them against the approved policy.",
        "role": "Defence"
      }
    ]
  }
])
