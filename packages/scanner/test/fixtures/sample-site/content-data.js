// Static data is discoverable without executing this file.
const COVERS = {
  battleGearTournament1: {
    tag: "Fantasy",
    title: "Battle Gear Tournament",
    desc: "A sample cover description.",
    versions: [
      { label: "Front cover", image: "/covers/battle-front.jpg" },
      { label: "Full wrap", image: "/covers/battle-wrap.jpg" }
    ]
  },
  carioncraft: {
    tag: "Fantasy",
    title: "Carioncraft",
    desc: "Another sample cover."
  },
  coldSteelMac: {
    tag: "Sci-Fi",
    title: "Cold Steel"
  },
  runtimeOnly: buildCover()
};

const projects = [
  { tag: "Novel", title: "Sample Novel", desc: "A project description.", link: "/books.html" },
  { tag: "Art", title: "Sample Illustration", desc: "An art description." },
  { tag: "Design", title: "Sample Design", desc: "A design description." }
];

window.dynamicContent = loadFromServer();
