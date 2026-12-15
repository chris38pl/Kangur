import type { ReleaseNotes } from "../types";

import v100 from "./1.0.0.json";
import v101 from "./1.0.1.json";
import v102 from "./1.0.2.json";
import v103 from "./1.0.3.json";
import v104 from "./1.0.4.json";
import v105 from "./1.0.5.json";
import v106 from "./1.0.6.json";
import v107 from "./1.0.7.json";
import v108 from "./1.0.8.json";
import v109 from "./1.0.9.json";
import v1010 from "./1.0.10.json";
import v1011 from "./1.0.11.json";

/**
 * Explicit Metro registry. Adding a release = new JSON + one import line here.
 * Do not edit UI components when shipping notes.
 */
export const RELEASE_NOTES_RAW: ReleaseNotes[] = [
  v100 as ReleaseNotes,
  v101 as ReleaseNotes,
  v102 as ReleaseNotes,
  v103 as ReleaseNotes,
  v104 as ReleaseNotes,
  v105 as ReleaseNotes,
  v106 as ReleaseNotes,
  v107 as ReleaseNotes,
  v108 as ReleaseNotes,
  v109 as ReleaseNotes,
  v1010 as ReleaseNotes,
  v1011 as ReleaseNotes,
];
