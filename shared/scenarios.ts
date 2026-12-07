import type { Scenario } from "./types.ts";

type GiftSeed = [name: string, icon: string, description: string];
const cases: [
  title: string,
  prompt: string,
  gifts: [GiftSeed, GiftSeed, GiftSeed],
  narrator: string,
][] = [
  [
    "The office swap",
    "The office gift exchange has three unclaimed packages. HR wants the evidence gone before Monday.",
    [
      [
        "Inflatable reindeer",
        "🦌",
        "Self-inflates during serious conversations.",
      ],
      ["Karaoke microphone", "🎤", "Has one setting. Stadium."],
      ["Leaf blower", "🍃", "Gift-wrapped with the batteries in."],
    ],
    "HR has updated the dress code to include plausible deniability.",
  ],
  [
    "A very warm alibi",
    "Someone wrapped a hot parcel and put it under a plastic tree. The tree has questions.",
    [
      ["Suspiciously warm fruitcake", "🍰", "It has been warm since Tuesday."],
      ["Gravy fountain", "⛲", "Runs on two litres of regret."],
      ["Dancing Santa", "🎅", "Two metres tall and refuses to stop."],
    ],
    "The tree is asking for a lawyer and better ventilation.",
  ],
  [
    "Grandma's return policy",
    "Grandma kept the receipts. Someone replaced all of them with handwritten compliments.",
    [
      ["Knitted oven mitt", "🧤", "One mitt. Left hand only."],
      ["Emergency tea kettle", "🫖", "Whistles whenever someone lies."],
      ["Singing slippers", "🥿", "Every step is a different key."],
    ],
    "Grandma says she knew the whole time. Nobody doubts her.",
  ],
  [
    "The cabin stakeout",
    "Snowed in with three presents and one outlet. The cabin group chat is getting ugly.",
    [
      ["Decorative log", "🪵", "A branch with its own certificate."],
      ["Heated seat cushion", "🪑", "Warm enough to end friendships."],
      ["Yodeling alarm clock", "⏰", "Snooze only makes it louder."],
    ],
    "The cabin has voted to evict the alarm clock.",
  ],
  [
    "Airport gift inspection",
    "Three unmarked presents are circling baggage claim. One has demanded priority boarding.",
    [
      ["Travel lint roller", "🧳", "Picks up lint and old grudges."],
      ["Tiny neck pillow", "💤", "Fits a hamster in business class."],
      ["Motorized suitcase", "🛴", "Has already missed two flights."],
    ],
    "The suitcase has more air miles than anybody at this party.",
  ],
  [
    "A potluck problem",
    "Dinner is ready. Someone put the Secret Santa gifts next to the serving spoons.",
    [
      ["Collapsible salad", "🥗", "Requires a pump and an apology."],
      ["Personal fondue set", "🫕", "For when sharing has gone too far."],
      ["Gravy helmet", "🪖", "Keeps the gravy at eye level."],
    ],
    "A witness has asked for the salad to be served flat.",
  ],
  [
    "Neighbourhood watch",
    "The street's holiday display broke a local record. Three mystery gifts are being blamed.",
    [
      ["Six-foot candy cane", "🍬", "Blocks one full lane."],
      ["Solar snow globe", "🌐", "Needs direct sunlight to snow."],
      ["Motion-sensing choir", "🎶", "Sings at passing squirrels."],
    ],
    "The squirrels have retained legal counsel.",
  ],
  [
    "The sleigh delay",
    "The sleigh is grounded. Its onboard duty-free shop is auctioning the last three items.",
    [
      ["Reindeer air freshener", "🌲", "Smells like a wet scarf."],
      ["Priority boarding bell", "🔔", "Lets you stand in a shorter line."],
      ["Rocket-powered sled", "🛷", "Brake sold separately."],
    ],
    "The North Pole has filed this under weather.",
  ],
  [
    "The tiny gala",
    "A formal party for pets just lost its best-dressed prize. Three packages are under suspicion.",
    [
      ["Hamster tuxedo", "🐹", "Black tie, tiny tail."],
      ["Cat portrait voucher", "🐱", "Sitting still sold separately."],
      ["Dog disco collar", "🐕", "Has a midnight strobe setting."],
    ],
    "The dog would like to thank its stylist and the sofa.",
  ],
  [
    "The gift receipt ring",
    "Every receipt is for the exact same amount. The cashier insists this is normal.",
    [
      ["Unmarked coupon", "🧾", "May be redeemable for another coupon."],
      ["Pocket stamp kit", "🏷️", "One stamp reads ALLEGEDLY."],
      ["Confetti cash register", "🎊", "Makes change and a scene."],
    ],
    "The cashier has asked to be paid in silence.",
  ],
  [
    "Holiday talent night",
    "The talent show needs a closer. Three gifts have applied without an audition.",
    [
      ["Accordion lesson", "🪗", "One lesson. The neighbours get three."],
      ["Tap shoes", "👞", "A matched set in mismatched sizes."],
      ["Portable fog machine", "🌫️", "The manual starts with evacuate."],
    ],
    "The judges gave the fog a standing ovation by mistake.",
  ],
  [
    "The snowman incident",
    "A snowman turned up wearing your scarf. Three parcels were left in its footprints.",
    [
      ["Spare carrot", "🥕", "One bite has already been taken."],
      ["Luxury scarf", "🧣", "Sweater weather with a receipt."],
      ["Battery-powered nose", "⛄", "Blinks when it senses a lie."],
    ],
    "The snowman remains very cool under questioning.",
  ],
  [
    "Cousin group chat",
    "Three delivery notifications hit the family chat. Nobody remembers ordering anything.",
    [
      ["Family calendar", "📅", "Every birthday is marked maybe."],
      ["Duplicate cousin mug", "☕", "Says favorite cousin on both sides."],
      ["Remote-controlled doorbell", "🚪", "Can ring from three houses away."],
    ],
    "The group chat now has 63 unread messages and one suspect.",
  ],
  [
    "The school pageant",
    "The final scene needs one more prop. The stage manager found three gifts in the wings.",
    [
      ["Cardboard moon", "🌙", "Has a visible price sticker."],
      ["Locally sourced halo", "😇", "Formerly a lampshade."],
      ["Snow cannon", "❄️", "The warranty expressly mentions wigs."],
    ],
    "The moon has thanked its understudy.",
  ],
  [
    "The midnight snack",
    "Something rustled beneath the tree at midnight. There are crumbs on all three packages.",
    [
      ["Mint-flavored crackers", "🍘", "Fresh breath, strange aftertaste."],
      ["Fancy cookie tin", "🍪", "May contain sewing supplies."],
      ["Self-refilling popcorn bowl", "🍿", "Great news for the sofa."],
    ],
    "The crumbs declined to make a formal statement.",
  ],
  [
    "Snow globe custody",
    "A collectible snow globe has been mentioned in a family will. Three lookalikes have surfaced.",
    [
      ["Empty snow globe", "🔮", "Clear skies all year."],
      ["Snow globe repair kit", "🛠️", "Includes a teaspoon of weather."],
      ["Disco snow globe", "🪩", "One shake reserves the dance floor."],
    ],
    "The estate has been divided into three equal flurries.",
  ],
  [
    "The wrapping paper trial",
    "Someone used the last of the nice wrapping paper. Three parcels are on the evidence table.",
    [
      ["Single bow", "🎀", "Still stuck to a previous gift."],
      ["Reusable gift sack", "🎁", "Has every previous owner's name."],
      ["Self-wrapping gift box", "📦", "Has wrapped the tape dispenser twice."],
    ],
    "The bow is cooperating in exchange for a fresh piece of tape.",
  ],
  [
    "A chimney mix-up",
    "Three packages came down the wrong chimney. A soot trail links them to the punch bowl.",
    [
      ["Chimney brush", "🧹", "A gift with an implied chore."],
      ["Heatproof stocking", "🧦", "Holds one sensible orange."],
      ["Motorized chimney hat", "🎩", "Launches at the first sneeze."],
    ],
    "The chimney has been cleared of all wrongdoing and most of the soot.",
  ],
  [
    "The ornament audit",
    "Someone counted the ornaments. There are three extra, and one is making a noise.",
    [
      ["Unfinished bauble", "🔴", "The glitter comes separately."],
      ["World's tiniest wreath", "🟢", "Ideal for a mouse's front door."],
      ["Talking ornament", "🗣️", "Repeats what it hears at dinner."],
    ],
    "The ornament has been asked to forget what it heard over dessert.",
  ],
  [
    "The holiday photo",
    "The group photo comes out beautifully, except for the mysterious packages in the front row.",
    [
      ["Tripod foot", "📷", "The other two legs are on order."],
      ["Matching festive hats", "🧢", "One size fits two cousins."],
      ["Auto-zoom selfie stick", "🤳", "It picks its own favourite relative."],
    ],
    "Everyone has requested the version in which they look innocent.",
  ],
];

export const scenarios: Scenario[] = cases.map(
  ([title, prompt, gifts, narrator], index) => ({
    id: "case-" + (index + 1),
    title,
    prompt,
    gifts: gifts.map(([name, icon, description], slot) => ({
      id: ["A", "B", "C"][slot],
      name,
      icon,
      description,
    })),
    leastLoved: "A",
    wildest: "C",
    voteQuestion: "Who looks most suspicious?",
    narrator,
  }),
);
