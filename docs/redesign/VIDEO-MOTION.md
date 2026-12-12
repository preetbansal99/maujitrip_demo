# Voyara walkthrough → MaujiTrip motion

**Mode A · Phase 1 · reference evidence, not a deployed parity result.** Verified constant 60 fps by packet timestamps (10 ticks at 1/600 s). Decoded all 11,864 frames, 3364 × 2018, 197.733 s. Frame numbers start at 0. No interpolation. Full-frame changes and band motion were measured at 416 × 250; 40 coarse frames guided focused native-rate PNG windows at 640 × 384 and native-resolution detail crops. Footage, frame ledger, keyframes, segment triples and model fits remain private.

## Home opening

The first frame is settled. At f65 (1.083 s) the copy resets over the train photograph. The fixed logo and menu are present immediately. A second clean entrance occurs on Menu → Home at f11592 (193.200 s). **No credential entry or sign-in transition appears in the recording.** Replaying this entrance after login is a design choice, not a measured login animation.

| Layer | First reset: visible → settled | Return home: visible → settled | Rise¹ |
|---|---:|---:|---:|
| Badge | f81–106 | f11604–11627 | 5.8 |
| Dark heading | f89–126 | f11611–11648 | 14.4 |
| Muted second line | f89–125 | f11611–11647 | 14.4 |
| Supporting copy | f97–129 | f11619–11651 | 10.9 |
| Search pill | f107–139 | f11628–11661 | 14.4 |

¹ Pixels on the 640-wide analysis canvas, not CSS pixels. Visibility is relative foreground contrast (~4% → 98%), not computed opacity. The two lines rise as one, not letter by letter. No convincing font-size change or background zoom. On return, delays are 200/317/450/600 ms; the first reset adds ~80 ms. Heading rise takes 617 ms, fitted cubic-bezier(.239,.271,.371,.892), 0.52% normalized RMSE vs spring 0.64%. The rise is more reliable than small-label contrast.

## Fixed navigation

- Logo at ~17.3vw and circular menu at ~81.2vw center remain anchored. The 11 short tracking excursions coincide with bottom rubber-band motion of the whole page. Do not hide the header when scrolling or reproduce browser bounce.
- f11314 (188.567 s): two horizontal strokes change directly to an X. Button diameter is 96 recorded pixels. No lateral drawer. At f11316 a full-viewport forest appears; the photo alone settles from 1.0754× to 1× over 1,317 ms, origin near 50% 76%, cubic-bezier(.294,.466,.331,.948), 0.66% error vs spring 0.67%.
- Relative to f11314: prompt +117 ms; five links +167/250/300/383/450 ms; CTA +617 ms and contact +633 ms. Links rise ~8 analysis px over ~500–550 ms. Home hover shows a hand pointer without moving the label. Selecting Home cuts to the train. A standalone dismiss is not shown.

## Other interaction checks

Destination list opens at f303; date picker f762–777 (~267 ms); flexible grid f932; results f1320; FAQ toggles f2444/f2483. Scenic slide change f4803–4872: photo crossfade ~1,150 ms, cubic-bezier(.372,.342,.249,1.018), 0.50% error vs spring 1.21%; caption dissolves and reflows independently. Kyoto and Maldives details, contact, legal, about and a 404 appear. Scroll speed is user input.

Desktop only. Fits above 3% error or ≤5 active samples are low confidence, notably small labels and abrupt picker/FAQ changes. PNG samples: ink #1a2123, paper #f7f6f3; prefer live tokens. Use opacity and transforms only, no motion-dependent actions; reduced motion should reveal settled content immediately.
