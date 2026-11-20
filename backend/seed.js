require("dotenv").config();

const mongoose = require("mongoose");
const connectDB = require("./config/db");
const Novel = require("./models/Novel");
const Poem = require("./models/Poem");

const poems = [
  {
    title: "Morning Light",
    author: "AUA Poetry Club",
    category: "Nature",
    content:
      "The sun spills gold across the room,\nand dust turns into dancing stars.\nA quiet cup, an open window,\nthe world begins again.\n\nI hold this moment in my hands,\nsoft as paper, warm as bread,\nand let the morning write its poem\nupon the silence of my desk.",
    imageUrl: "",
  },
  {
    title: "Letters Never Sent",
    author: "AUA Poetry Club",
    category: "Love",
    content:
      "I wrote your name a hundred times\ninside the margins of my notes.\nThe ink grew tired before I did,\nthe page became a quiet room\nwhere you still sit, and smile, and stay\nexactly as I remember you.",
    imageUrl: "",
  },
  {
    title: "The Road Home",
    author: "AUA Poetry Club",
    category: "Reflection",
    content:
      "Somewhere beyond the last bright street\nthe road curves gently toward the sea.\nI walk it with a borrowed courage,\ncarrying the small, unnameable things\nthat make a life worth living:\na voice, a door, a waiting light.",
    imageUrl: "",
  },
  {
    title: "Rain on Campus",
    author: "AUA Poetry Club",
    category: "Nature",
    content:
      "Rain taps a rhythm on the glass\nand turns the courtyard into mirrors.\nStudents run with books held high,\nlaughing at the sudden storm.\nEven the old trees seem to dance,\ntheir leaves alive with silver light.",
    imageUrl: "",
  },
];

const novels = [
  {
    title: "The Lantern Keeper",
    author: "AUA Story Circle",
    category: "Fantasy",
    description:
      "When the lamps along the old coast begin to go dark one by one, a young keeper discovers that the light was never meant to guide ships alone.",
    coverImage: "",
    chapters: [
      {
        title: "Chapter One: The Last Light",
        content:
          "Mara had kept the lighthouse for only three weeks when the first lamp went out. It was a small thing at first, a flicker, a sigh of glass and oil, but by morning the whole western beam had vanished. The sea kept moving as if nothing had changed. Only the ships knew better.\n\nShe climbed the spiral stairs with a fresh wick in her pocket and a question she could not yet put into words: who else had noticed?",
      },
      {
        title: "Chapter Two: Salt and Paper",
        content:
          "In the drawer beneath the old logbook, Mara found a map drawn in fading ink. It marked seven lights along the coast, each one crossed out except her own. Beneath the final mark, in a handwriting she almost recognized, were four words:\n\n'Keep it burning. Remember us.'",
      },
    ],
  },
  {
    title: "A Season of Small Things",
    author: "AUA Story Circle",
    category: "Contemporary",
    description:
      "A quiet story about a bookshop, a late autumn, and the strangers who leave notes inside borrowed books.",
    coverImage: "",
    chapters: [
      {
        title: "Chapter One: The Note in Page Forty",
        content:
          "The book smelled of dust and oranges. Elias had almost returned it to the shelf when a folded slip of paper fell from between pages forty and forty-one. On it, in careful blue ink, someone had written: 'If you are reading this, you are exactly where you need to be.'\n\nHe stood very still for a moment, then laughed at himself, then slipped the note back into his coat pocket.",
      },
    ],
  },
  {
    title: "Where the River Turns",
    author: "AUA Story Circle",
    category: "Adventure",
    description:
      "Two friends follow an old river map into the hills and find that the greatest discovery is the one they almost missed at home.",
    coverImage: "",
    chapters: [
      {
        title: "Chapter One: The Map in the Attic",
        content:
          "The map was rolled inside a tin of forgottenButtons, its edges soft with age. Nina smoothed it across the attic floor and traced the blue line with one finger. 'Here,' she said, 'the river bends twice before it reaches the bridge. Nobody draws it like that anymore.'\n\nSam leaned closer. 'Then we should go see why.'\n\nThey were packed before noon.",
      },
    ],
  },
];

const upsert = async (Model, items) => {
  let inserted = 0;
  let updated = 0;

  for (const item of items) {
    const result = await Model.updateOne(
      { title: item.title, author: item.author },
      { $set: item },
      { upsert: true }
    );

    if (result.upsertedCount) inserted += 1;
    else updated += 1;
  }

  return { inserted, updated };
};

const seedOnce = async () => {
  await connectDB();

  const poemResult = await upsert(Poem, poems);
  const novelResult = await upsert(Novel, novels);

  console.log(`Poems: ${poemResult.inserted} added, ${poemResult.updated} already present.`);
  console.log(`Novels: ${novelResult.inserted} added, ${novelResult.updated} already present.`);
};

const seed = async () => {
  const maxAttempts = 5;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await seedOnce();
      console.log("Seed complete.");
      return;
    } catch (error) {
      await mongoose.disconnect().catch(() => {});

      if (attempt === maxAttempts) {
        console.error("Seed failed:", error.message);
        process.exitCode = 1;
        return;
      }

      console.warn(`Seed attempt ${attempt} failed, retrying...`);
      await new Promise((resolve) => setTimeout(resolve, 1000));
    } finally {
      await mongoose.disconnect().catch(() => {});
    }
  }
};

seed();


