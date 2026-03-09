# Muppet Stage — Artifact Prompt

Paste everything below the line into Claude Artifacts or ChatGPT to generate a complete animated muppet scene as a single HTML page.

---

Create a single self-contained HTML page — no external dependencies, no build tools — that plays an animated puppet show scene. Think South Park meets the Muppet Show: a 2D cutout-style character performing a short comedic bit on a theatrical stage.

## What it should look and feel like

**The character:**
- A funny, expressive puppet/muppet drawn in SVG — big oversized head, googly protruding eyes (like Kermit), a wide expressive mouth that opens and closes, stubby little arms, colorful body. Make it charming and goofy.
- The mouth is the star — it should open and close convincingly when the character "talks" (simulated lip sync, no real audio needed)
- The eyes should track where the character is looking, and blink randomly
- The face should show different emotions — surprised, happy, thinking, excited — through eyebrow changes
- Give the character personality through its design. Surprise me.

**The stage:**
- A warm, cozy theatrical stage — think a talk show set or a Muppet Show backdrop
- Include at least two props the character can interact with (look at, react to, reference in dialogue) — for example a TV showing something weird, a suspicious-looking plant, a framed portrait, whatever fits the scene
- Wooden floor, nice lighting feel, the works

**The performance:**
- The character should walk on stage from the left, notice something, react to it with emotion and movement, deliver 2-4 lines of funny dialogue (shown as subtitles), maybe do a double-take, then walk off stage
- It should feel like a real performance — not just text appearing. The character should move around the stage, look at things, change expressions, pause for comedic timing
- Simulated lip sync while "talking" — the mouth opens and closes in a natural-looking pattern
- Subtle idle animation when standing (gentle bob), bouncier movement when walking
- Write the dialogue yourself — make it theatrical, funny, and in character

**Comedy structure:**
- Setup → Escalation → Punchline + Tag. Plant a detail early, pay it off in the joke.
- Use silence (0.5-1s pauses) before punchlines to build anticipation
- Don't contradict what's visible on stage — if the audience can see something, the character's dialogue should be consistent with it
- Dramatic irony (audience knows what character doesn't) is funnier than impossible twists

**The vibe:**
- South Park / Muppet Show / puppet theater energy
- Dark page background, stage centered with dramatic shadow
- The whole thing should play automatically when the page loads and feel like watching a little show

## Constraints
- Single HTML file, everything inline (HTML + CSS + JS + SVG)
- No images, no external files, no libraries
- Pure SVG for all graphics — character, stage, props
- The scene plays once (no looping)
