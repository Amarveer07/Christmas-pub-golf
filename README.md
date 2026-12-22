# 🎄 Christmas Pub Golf · 2026

A standalone, mobile-first, live Christmas Pub Golf website, separate from the previous Broadgate Pub Golf site. This version includes five real teams, 9 drinking holes and 2 separately scored challenge stages. The design combines the clean Classic Christmas referee dashboard and the **Wonderland Edition** photo backdrop: a snowy village at night, illuminated pubs, festive lights and readable cream scorecards. The winter village image is bundled locally as an optimised WebP file, so no image hosting is needed.

## Included

- **Homepage:** live leaderboard first, then current pub, night progress, and latest penalties/bonuses.
- **Teams:** Christmas Trees (Sam + Eunice), Snowman (Catherine + Alfie), Reindeer (Quinlan + Maddy), Santa (Zack + Lydia), and Elf (Callum + Grace), with colour-coded festive themes.
- **Route:** all the real pubs, drinks and rules from the screenshots, plus Carry Your Partner after Hole 2 and Pairs Race after Hole 6.
- **Scorecard:** 11 side-by-side stage columns (9 hole columns + 2 additional challenge columns), individual sip breakdowns, combined team totals, and a public penalty/bonus log. Swipe across the wide table on mobile.
- **Referee control:** existing Firebase referee sign-in; per-player +/- sip counters and manual typing, all-team challenge results including confirmed zero, stage jumping, skip/restore, Undo, event finish/reopen, manually ordered ties, editable teams/players, editable route/challenges/drinks/rules, and editable penalty presets.

## Scoring rules

1. Each hole's score = **Player 1 sips + Player 2 sips**. No averaging.
2. All stage-linked bonuses and penalties are added to the *team* total, but each adjustment records whether it belongs to an individual or whole team, who it was, why, and when.
3. Stage adjustments count only once the relevant stage has been marked complete **and all five teams have valid scores**. An incomplete stage is visible on the scorecard but doesn't count on the leaderboard.
4. Challenge stages are scored separately and require a confirmed result for **each team**, including an explicit `0` for success/no points. Carry Your Partner defaults to a +3 team rule if the partner touches the floor. Pairs Race uses −2, −1, 0, +1, +2 for 1st–5th.
5. Overall bonuses and penalties (e.g. Best Dressed −2, Best Team Picture −3) count immediately.
6. **Skip entire stage** excludes both scores and stage-linked adjustments; **Undo last action** reverses a change; viewing another stage does not move official progress unless the referee explicitly chooses Set as Current.
7. **Finish Event** locks edits and displays the final leaderboard; **Reopen** unlocks it. If teams tie, ref may manually rank them without editing actual scores.
8. The referee may reset scores and progress while retaining teams, pubs, rules and themed design. All of those are editable from the website, so you can reuse it later.

**Practical note:** The referee can leave any team's score blank, jump ahead, and fill it in later. A blank is **not** treated as 0. Only complete, explicitly marked stages are counted. General penalty presets are editable and are not automatically applied. If someone becomes unwell, prioritise their safety rather than making them continue.

## Set up on GitHub Pages (no coding software required)

1. Create a **public** repository at https://github.com/new — recommended name: `christmas-pub-golf`.
2. Unzip the ZIP. On GitHub click **Add file → Upload files**, upload the website files **inside** the ZIP directly at the root of your new repository (no enclosing folder), and **Commit changes**. `README.md` and `firebase-rules-example.json` can be uploaded too; they don't affect the live site.
3. On GitHub open **Settings → Pages → Build and deployment**, select **Deploy from a branch**, `main`, `/(root)` and Save. Once published, with the recommended repo name, URLs will be:
   - Website: https://amarveer07.github.io/christmas-pub-golf/
   - Referee: https://amarveer07.github.io/christmas-pub-golf/admin.html
4. Your existing Firebase project is `broadgate-pub-golf`, and this site uses its **existing referee Email/Password account**. **Broadgate's old event data is untouched.**
5. Go to Firebase Console → `broadgate-pub-golf` → **Realtime Database → Rules**. Keep your existing rules but add a **public read** permission for `events/christmas-2026`; the existing `.write` rule must continue requiring your authenticated referee account. Example nesting:

   ```json
   "events": {
     "christmas-2026": { ".read": true }
   }
   ```

   Add that `events` property as a *sibling* of your existing `teams`, `settings`, and `history` properties, making sure the JSON commas are correct. If your original rules still match the earlier Broadgate configuration, `firebase-rules-example.json` is a complete example. **Never set `.write` to `true` publicly.**
6. Open the Christmas referee link and sign in with **the same Firebase referee email/password you previously created**. The first sign-in sets up the Christmas event automatically. If older temporary Christmas data was already initialised at this path, the referee page will offer **Start fresh Christmas edition**; this replaces **only Christmas** data.
7. Test by entering sample scores, awarding a penalty, completing a stage, and viewing the public live leaderboard. You can then **Reset scores & progress** from Ref → Settings before the night.

## Files

- `index.html`, `teams.html`, `scorecard.html`, `route.html` — public pages.
- `admin.html` — referee login and editor.
- `styles.css`, `wonderland-village.webp` and `winter-village.svg` — festive responsive design and original winter village scenery. The WebP file provides the photorealistic snowy background; the SVG is retained as an optional lightweight illustration.
- `logic.js` — event model, scoring rules and reusable team/stage data.
- `site.js`, `admin.js`, `config.js` — live public views, referee controls and Firebase connection.
- `firebase-rules-example.json` — documentation only, **not** an uploadable Firebase import; paste/merge in Firebase Console Rules.

## Reuse for another event

You can rename any team and player, alter the route, and edit the special rules using Ref → Teams / Route / Settings, then clear the scores to start again. For an independent new event while keeping historical Christmas records, duplicate the website with a different `EVENT_PATH` in `config.js` and add its matching Firebase `.read` rule.

**Deployment note:** The JavaScript code and scoring logic have been checked locally, including simulated browser actions. Live Firebase Authentication, Realtime Database permissions and GitHub Pages publication must be verified after you deploy; they can't be fully tested offline.

## Wonderland Edition design refresh

This package **replaces** the earlier `Christmas-Pub-Golf-2026-Website.zip`. Upload **this** package rather than combining files from two different versions. The new code keeps the same separate Christmas Firebase event path and all referee features. In particular, the wide public scorecard now shows exactly 11 stage columns as requested.
