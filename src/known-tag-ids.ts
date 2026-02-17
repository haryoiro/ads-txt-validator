/**
 * Known TAG (Trustworthy Accountability Group) Certification Authority IDs
 * for major advertising systems.
 *
 * Sources:
 *   - sellers.json from each ad exchange (via well-known.dev)
 *   - Cross-referenced with ads.txt files from NYTimes, CNN, Guardian, WashPost, Forbes
 *   - TAG Member Registry (tagtoday.net/registry)
 *
 * Verification methodology:
 *   Each ID was confirmed by at least TWO independent sources:
 *   (1) the exchange's own sellers.json `identifiers.tag_id` field, and/or
 *   (2) consistent usage across 3+ major publisher ads.txt files.
 *
 *   Entries that could not be verified from multiple sources have been removed
 *   to avoid false-positive warnings.
 *
 * Last verified: 2026-02-17
 */
export const KNOWN_TAG_IDS: ReadonlyMap<string, string> = new Map([
  // ========== Google ==========
  ["google.com", "f08c47fec0942fa0"],
  ["googlesyndication.com", "f08c47fec0942fa0"],
  ["doubleclick.net", "f08c47fec0942fa0"],

  // ========== Xandr (Microsoft / AppNexus) ==========
  ["appnexus.com", "f5ab79cb980f11d1"],
  ["adnxs.com", "f5ab79cb980f11d1"],
  ["xandr.com", "f5ab79cb980f11d1"],

  // ========== Index Exchange ==========
  ["indexexchange.com", "50b1c356f2c5c8fc"],

  // ========== OpenX ==========
  // NOTE: Previously had "539191206" which was a publisher account ID, not a TAG ID
  ["openx.com", "6a698e2ec38604c6"],

  // ========== PubMatic ==========
  ["pubmatic.com", "5d62403b186f2ace"],

  // ========== Magnite (Rubicon Project / SpotX) ==========
  ["rubiconproject.com", "0bfd66d529a55807"],
  ["magnite.com", "0bfd66d529a55807"],
  ["spotx.tv", "7842df1d2fe2db34"],
  ["spotxchange.com", "7842df1d2fe2db34"],

  // ========== Yahoo / Verizon Media ==========
  ["yahoo.com", "e1a5b5b6e3255540"],
  ["oath.com", "e1a5b5b6e3255540"],
  ["advertising.com", "e1a5b5b6e3255540"],
  ["aol.com", "e1a5b5b6e3255540"],

  // ========== TripleLift ==========
  // NOTE: Previously had "6c33edb1aff87a21" — corrected per sellers.json + 5 publisher cross-ref
  ["triplelift.com", "6c33edb13117fd86"],

  // ========== Criteo ==========
  ["criteo.com", "9fac4a4a87c2a44f"],

  // ========== The Media Grid ==========
  ["themediagrid.com", "35d5010d7789b49d"],

  // ========== Sharethrough ==========
  ["sharethrough.com", "d53b998a7bd4ecd2"],

  // ========== Sovrn ==========
  ["sovrn.com", "fafdf38b16bf6b2b"],
  ["lijit.com", "fafdf38b16bf6b2b"],

  // ========== Equativ (Smart AdServer) ==========
  ["smartadserver.com", "060d053dcf45cbf3"],

  // ========== PulsePoint ==========
  ["contextweb.com", "89ff185a4c4e857c"],

  // ========== Conversant ==========
  ["conversantmedia.com", "03113cd04947736d"],

  // ========== 33Across ==========
  ["33across.com", "bbea06d9c4d2853c"],

  // ========== Adyoulike ==========
  ["adyoulike.com", "4ad745ead2958bf7"],

  // ========== Media.net ==========
  // NOTE: Previously had "8CU529Y37" which was a publisher account ID, not a TAG ID
  ["media.net", "818f58666cabc936"],

  // ========== Amazon ==========
  // NOTE: Previously had "cd54016898dfc8ab" — corrected per Amazon's own ads.txt + sellers.json
  ["amazon-adsystem.com", "4582cc3fa09ce42f"],

  // ========== Teads ==========
  ["teads.com", "15a9c44f6d26cbe1"],
  ["teads.tv", "15a9c44f6d26cbe1"],

  // ========== Taboola ==========
  ["taboola.com", "c228e6794e811952"],

  // ========== Outbrain ==========
  // NOTE: Previously had "7f47f1becf14d260" — corrected per sellers.json
  ["outbrain.com", "0f386b90a31b81ee"],

  // ========== InMobi ==========
  ["inmobi.com", "83e75a7ae333ca9d"],

  // ========== Smaato ==========
  ["smaato.com", "07bcf65f187117b4"],

  // ========== Digital Turbine (AdColony / Fyber) ==========
  ["adcolony.com", "1ad675c9de6b5176"],
  // NOTE: Fyber's TAG ID is same as AdColony (both Digital Turbine)
  ["fyber.com", "1ad675c9de6b5176"],

  // ========== Unity Ads ==========
  // NOTE: Previously had "96cabb5fbdde37a6" — corrected per sellers.json (a6 → a7)
  ["unity.com", "96cabb5fbdde37a7"],
  ["unityads.unity3d.com", "96cabb5fbdde37a7"],

  // ========== Liftoff / Vungle ==========
  // NOTE: Previously had "6c8d5f95897a5a3b" which belongs to LoopMe
  ["liftoff.io", "c107d686becd2d77"],
  ["vungle.com", "c107d686becd2d77"],

  // ========== GumGum ==========
  // NOTE: Previously had "c6e04a4b249edc68" — corrected per sellers.json + 3 publisher cross-ref
  ["gumgum.com", "ffdef49475d318a9"],

  // ========== Yieldmo ==========
  // NOTE: Previously had "7e936b1feafdaa61" — corrected per sellers.json
  ["yieldmo.com", "6a92c77cfc3d2258"],

  // ========== LoopMe ==========
  ["loopme.com", "6c8d5f95897a5a3b"],

  // ========== Sonobi ==========
  ["sonobi.com", "d1a215d9eb5aee9e"],

  // ========== IronSource ==========
  // NOTE: Previously had "75fdd4d0b65a4b1d" — corrected per sellers.json
  ["ironsrc.com", "79929e88b2ba73bc"],

  // ========== Ogury ==========
  // NOTE: Previously had "d4c29acad76ce94f" — corrected per sellers.json
  ["ogury.com", "89744fa00d7520a6"],

  // ========== EMX Digital / Brealtime ==========
  // NOTE: Previously had "1e1d41537f7cad4f" — corrected (4f → 7f)
  ["emxdgt.com", "1e1d41537f7cad7f"],

  // ========== Undertone ==========
  // NOTE: Previously had "f962a4afee8cfa78" — corrected per sellers.json
  ["undertone.com", "d954590d0cb265b9"],

  // ========== Kargo ==========
  // NOTE: Previously had "b8a9e12f58cb4e78" — corrected per sellers.json + WashPost ads.txt
  ["kargo.com", "98ccdd9948ed08da"],

  // ========== LKQD ==========
  // NOTE: Previously had "59c49fa9d9d0befb" — corrected per sellers.json
  ["lkqd.com", "59c49fa9598a0117"],

  // ========== Adform ==========
  ["adform.com", "9f5210a2f0999e32"],

  // ========== Connatix ==========
  ["connatix.com", "2af98acdee0e81ed"],

  // ========== Nativo ==========
  ["nativo.com", "59521ca7cc5e9fee"],

  // ========== Dianomi ==========
  ["dianomi.com", "61e7d0a6019f7cfc"],

  // ========== RhythmOne ==========
  ["rhythmone.com", "a670c89d4a324e47"],

  // ========== Telaria / Tremor Hub ==========
  ["telaria.com", "1a4e959a1b50034a"],
  ["tremorhub.com", "1a4e959a1b50034a"],

  // ========== Beachfront ==========
  ["beachfront.com", "e2541279e8e2ca4d"],

  // ========== e-Planning ==========
  ["e-planning.net", "c1ba615865ed87b2"],

  // ========== District M ==========
  ["districtm.io", "3fd707be9c4527c3"],

  // ========== Unruly Media ==========
  ["video.unrulymedia.com", "98c21ef9a666c68b"],

  // ========== Insticator ==========
  ["insticator.com", "b3511ffcafb23a32"],

  // ========== PubNative ==========
  ["pubnative.net", "d641df8625486a7b"],
]);
