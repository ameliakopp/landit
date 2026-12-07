# Quiz photos: brief for the photo agent

`quiz-photos.csv` lists **2,432 photos**, one per row. Every quiz answer gets its own photo, so no photo repeats anywhere in the quiz.

| Kind | Count | Saved as | Shown on |
|---|---|---|---|
| Answer photos | 2,270 | `img/c/<question>.<answer>.jpg`, e.g. `img/c/hardware.q1.c.jpg` | the answer tiles of the role questions |
| Kind of work photos | 162 | `img/fn/<kind of work>.jpg`, e.g. `img/fn/eng.mechanical.jpg` | "Which kind of work pulls you most?" |

## Columns
- **file:** the exact path and name to save it under. Keep it exactly as written.
- **kind, area, field:** where it sits in the career database.
- **question, answer:** what the student sees. The answer is printed under the photo.
- **points to:** the role(s) that answer leads to.
- **shot:** what the photo must show. **This is the brief.**

## Rules
1. **Show exactly what the shot says.** The key action and object must be visible at a glance. A generic person at a laptop is not enough.
   - Example: "Build a drop rig, drop 30 units" needs a device falling from a test rig, not just an engineer.
2. **No repeats.** Never use the same photo for two files, even across questions.
3. **Answers to the same question must look clearly different** from each other.
4. **Real photographs only.** No illustrations, AI images, text overlays or watermarks. Avoid visible brand logos where possible.
5. **Format:** JPG, 1200×900 (4:3), subject centered.
6. **Licenses:** Unsplash License, Pexels License, public domain, or CC BY / CC BY-SA. Fill in `manifest.csv` like the role photo sets: file, source page, photographer, credit URL, license. CC BY and CC BY-SA photos are shown with a credit, so note those clearly.
7. People in their 20s–30s where it's natural, with a mix of genders and backgrounds.

## Delivery
A zip with `img/c/…jpg`, `img/fn/…jpg` and `manifest.csv`. It can come in batches (for example one area at a time). Each photo goes live as soon as its file is added, and until then the quiz falls back to the role photos.
