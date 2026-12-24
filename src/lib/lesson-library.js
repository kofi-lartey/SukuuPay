/* Lesson Note Content Library - ES module.
   Item shape: { id, name, category, subject, type, value, info }
   type: "latex" | "text" | "svg" */
const root = typeof window !== "undefined" ? window : globalThis;
const items = [];
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
function add(category, subject, type, rows) {
  rows.forEach(([name, value, info = ""]) =>
    items.push({ id: slug(category + "-" + name), name, category, subject, type, value, info }));
}

/* ---------- EQUATIONS (LaTeX) ---------- */
add("Equations", "Mathematics", "latex", [
  ["Quadratic formula", String.raw`x=\frac{-b\pm\sqrt{b^2-4ac}}{2a}`, "Roots of ax²+bx+c=0"],
  ["Pythagoras theorem", String.raw`a^2+b^2=c^2`, "Right-angled triangles"],
  ["Area of a circle", String.raw`A=\pi r^2`],
  ["Circumference", String.raw`C=2\pi r`],
  ["Area of a triangle", String.raw`A=\frac{1}{2}bh`],
  ["Area of a trapezium", String.raw`A=\frac{1}{2}(a+b)h`],
  ["Volume of a cylinder", String.raw`V=\pi r^2h`],
  ["Volume of a sphere", String.raw`V=\frac{4}{3}\pi r^3`],
  ["Gradient", String.raw`m=\frac{y_2-y_1}{x_2-x_1}`],
  ["Simple interest", String.raw`I=\frac{PRT}{100}`, "R is the rate in percent"],
  ["Compound interest", String.raw`A=P\left(1+\frac{r}{100}\right)^n`],
  ["Sine rule", String.raw`\frac{a}{\sin A}=\frac{b}{\sin B}=\frac{c}{\sin C}`],
  ["Cosine rule", String.raw`c^2=a^2+b^2-2ab\cos C`],
  ["Mean", String.raw`\bar{x}=\frac{\sum x}{n}`]
]);
add("Equations", "Physics", "latex", [
  ["Speed", String.raw`v=\frac{d}{t}`],
  ["Acceleration", String.raw`a=\frac{v-u}{t}`],
  ["Newton second law", String.raw`F=ma`],
  ["Weight", String.raw`W=mg`],
  ["Density", String.raw`\rho=\frac{m}{V}`],
  ["Pressure", String.raw`P=\frac{F}{A}`],
  ["Work done", String.raw`W=Fd`],
  ["Kinetic energy", String.raw`E_k=\frac{1}{2}mv^2`],
  ["Potential energy", String.raw`E_p=mgh`],
  ["Ohm law", String.raw`V=IR`],
  ["Electrical power", String.raw`P=VI`],
  ["Wave speed", String.raw`v=f\lambda`]
]);
add("Equations", "Chemistry", "latex", [
  ["Photosynthesis", String.raw`6CO_2+6H_2O\rightarrow C_6H_{12}O_6+6O_2`, "Needs light and chlorophyll"],
  ["Aerobic respiration", String.raw`C_6H_{12}O_6+6O_2\rightarrow 6CO_2+6H_2O`, "Releases energy"],
  ["Neutralisation", String.raw`HCl+NaOH\rightarrow NaCl+H_2O`],
  ["Formation of water", String.raw`2H_2+O_2\rightarrow 2H_2O`],
  ["Combustion of methane", String.raw`CH_4+2O_2\rightarrow CO_2+2H_2O`],
  ["Moles", String.raw`n=\frac{m}{M}`, "mass ÷ molar mass"],
  ["Concentration", String.raw`c=\frac{n}{V}`]
]);

/* ---------- ANIMALS (emoji, grouped by class) ---------- */
const animals = {
  Mammals: "Lion 🦁,Elephant 🐘,Giraffe 🦒,Zebra 🦓,Monkey 🐒,Gorilla 🦍,Dog 🐕,Cat 🐈,Cow 🐄,Goat 🐐,Sheep 🐑,Horse 🐎,Pig 🐖,Rabbit 🐇,Bat 🦇,Whale 🐋,Dolphin 🐬,Camel 🐪",
  Birds: "Hen 🐔,Rooster 🐓,Duck 🦆,Eagle 🦅,Owl 🦉,Parrot 🦜,Penguin 🐧,Peacock 🦚,Swan 🦢,Dove 🕊️,Turkey 🦃,Flamingo 🦩",
  Reptiles: "Crocodile 🐊,Snake 🐍,Lizard 🦎,Turtle 🐢",
  Amphibians: "Frog 🐸",
  Fish: "Fish 🐟,Tropical fish 🐠,Shark 🦈,Pufferfish 🐡",
  Insects: "Bee 🐝,Butterfly 🦋,Ant 🐜,Ladybird 🐞,Grasshopper 🦗,Mosquito 🦟,Housefly 🪰,Cockroach 🪳",
  "Other invertebrates": "Spider 🕷️,Scorpion 🦂,Snail 🐌,Worm 🪱,Octopus 🐙,Crab 🦀"
};
Object.entries(animals).forEach(([group, list]) =>
  add("Animals", "Biology", "text", list.split(",").map(pair => {
    const i = pair.lastIndexOf(" ");
    return [pair.slice(0, i), pair.slice(i + 1), group];
  })));

/* ---------- SHAPES (SVG) ---------- */
const svg = body =>
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100" ' +
  'fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round">' +
  body + "</svg>";
function polygon(sides) {
  const pts = [];
  for (let i = 0; i < sides; i++) {
    const a = -Math.PI / 2 + (2 * Math.PI * i) / sides + (sides % 2 ? 0 : Math.PI / sides);
    pts.push((50 + 44 * Math.cos(a)).toFixed(1) + "," + (50 + 44 * Math.sin(a)).toFixed(1));
  }
  return svg('<polygon points="' + pts.join(" ") + '"/>');
}
add("Shapes", "Mathematics", "svg", [
  ["Circle", svg('<circle cx="50" cy="50" r="44"/>'), "Every point is the same distance from the centre"],
  ["Oval", svg('<ellipse cx="50" cy="50" rx="45" ry="28"/>')],
  ["Semicircle", svg('<path d="M6 68 A44 44 0 0 1 94 68 Z"/>')],
  ["Square", svg('<rect x="14" y="14" width="72" height="72"/>'), "4 equal sides"],
  ["Rectangle", svg('<rect x="6" y="26" width="88" height="48"/>')],
  ["Equilateral triangle", polygon(3), "3 equal sides"],
  ["Right angled triangle", svg('<path d="M14 14 V86 H86 Z M14 74 H26 V86"/>')],
  ["Parallelogram", svg('<polygon points="26,24 94,24 74,76 6,76"/>')],
  ["Trapezium", svg('<polygon points="28,24 72,24 94,76 6,76"/>')],
  ["Rhombus", svg('<polygon points="50,6 80,50 50,94 20,50"/>')],
  ["Kite", svg('<polygon points="50,6 80,36 50,94 20,36"/>')],
  ["Pentagon", polygon(5), "5 sides"],
  ["Hexagon", polygon(6), "6 sides"],
  ["Heptagon", polygon(7), "7 sides"],
  ["Octagon", polygon(8), "8 sides"],
  ["Cube", svg('<path d="M14 34 H66 V86 H14 Z M14 34 L34 14 H86 L66 34 M86 14 V66 L66 86"/>'), "6 faces, 12 edges, 8 vertices"],
  ["Cylinder", svg('<ellipse cx="50" cy="20" rx="32" ry="12"/><path d="M18 20 V78 A32 12 0 0 0 82 78 V20"/>')],
  ["Cone", svg('<path d="M50 8 L18 78 A32 12 0 0 0 82 78 Z"/><path d="M18 78 A32 12 0 0 1 82 78" stroke-dasharray="4 5"/>')],
  ["Sphere", svg('<circle cx="50" cy="50" r="44"/><path d="M6 50 A44 15 0 0 0 94 50"/><path d="M6 50 A44 15 0 0 1 94 50" stroke-dasharray="4 5"/>')],
  ["Square pyramid", svg('<path d="M50 8 L10 74 L62 90 L90 66 Z M50 8 L62 90"/><path d="M10 74 L38 52 L90 66 M38 52 L50 8" stroke-dasharray="4 5"/>')]
]);

/* ---------- SYMBOLS (Unicode) ---------- */
const symbols = {
  Mathematics: "Plus +,Minus −,Multiply ×,Divide ÷,Equals =,Not equal ≠,Approximately ≈,Less than <,Greater than >,Less or equal ≤,Greater or equal ≥,Plus minus ±,Square root √,Cube root ∛,Pi π,Infinity ∞,Degree °,Angle ∠,Perpendicular ⊥,Parallel ∥,Sum ∑,Integral ∫,Percent %,Therefore ∴,Element of ∈,Subset ⊂,Union ∪,Intersection ∩,Empty set ∅",
  Physics: "Alpha α,Beta β,Gamma γ,Delta Δ,Theta θ,Lambda λ,Mu μ,Rho ρ,Omega Ω",
  Chemistry: "Reaction arrow →,Reversible ⇌,Gas given off ↑,Precipitate ↓",
  Biology: "Male ♂,Female ♀"
};
Object.entries(symbols).forEach(([subject, list]) =>
  add("Symbols", subject, "text", list.split(",").map(pair => {
    const i = pair.lastIndexOf(" ");
    return [pair.slice(0, i), pair.slice(i + 1)];
  })));

/* ---------- SCIENCE EQUIPMENT (SVG) ---------- */
add("Science equipment", "Science", "svg", [
  ["Beaker", svg('<path d="M22 14 H26 V86 Q26 90 30 90 H74 Q78 90 78 86 V14"/><path d="M26 54 H78 M64 30 H78 M68 42 H78 M64 66 H78"/>'), "Holds and mixes liquids"],
  ["Conical flask", svg('<path d="M40 8 H60 M43 8 V38 L16 86 Q14 92 22 92 H78 Q86 92 84 86 L57 38 V8"/><path d="M28 66 H72"/>'), "Swirling without spilling"],
  ["Round bottom flask", svg('<path d="M40 8 H60 M43 8 V40 A27 27 0 1 0 57 40 V8"/><path d="M25 68 H75"/>'), "Even heating"],
  ["Test tube", svg('<path d="M36 8 H64 M40 8 V78 A10 10 0 0 0 60 78 V8 M40 52 H60"/>'), "Small reactions"],
  ["Measuring cylinder", svg('<path d="M36 8 L40 12 V86 H60 V8 M28 92 H72 M40 86 V92 M60 86 V92"/><path d="M50 24 H60 M52 36 H60 M50 48 H60 M52 60 H60 M50 72 H60"/>'), "Measures liquid volume"],
  ["Funnel", svg('<path d="M14 18 H86 L56 56 V90 L44 82 V56 Z"/>'), "Pouring and filtering"],
  ["Bunsen burner", svg('<path d="M44 42 V82 H56 V42 M26 92 H74 L66 82 H34 Z M44 70 H14"/><path d="M50 6 Q68 28 50 40 Q32 28 50 6 Z"/>'), "Heating"],
  ["Tripod stand", svg('<path d="M14 24 H86 M24 24 L14 92 M76 24 L86 92 M50 24 V80"/>'), "Supports apparatus over a flame"],
  ["Thermometer", svg('<path d="M44 66 V14 A6 6 0 0 1 56 14 V66 A15 15 0 1 1 44 66 Z M50 36 V78"/><circle cx="50" cy="78" r="7" fill="currentColor"/>'), "Measures temperature"],
  ["Magnifying glass", svg('<circle cx="40" cy="40" r="28"/><path d="M60 60 L90 90" stroke-width="8"/>'), "Enlarges small objects"],
  ["Microscope", svg('<path d="M18 92 H82 M34 92 V82 H66 V92 M62 82 C82 70 82 40 58 30 M28 62 H60"/><path d="M36 14 L48 8 L64 40 L52 46 Z M55 44 L59 52"/>'), "Views cells"],
  ["Petri dish", svg('<ellipse cx="50" cy="44" rx="42" ry="16"/><path d="M8 44 V58 A42 16 0 0 0 92 58 V44"/>'), "Growing microorganisms"],
  ["Dropper", svg('<path d="M40 30 V16 A10 10 0 0 1 60 16 V30 M36 30 H64 M44 30 V66 L50 80 L56 66 V30"/><circle cx="50" cy="90" r="4"/>'), "Adds liquid drop by drop"],
  ["Magnet", svg('<path d="M18 12 H36 V56 A14 14 0 0 0 64 56 V12 H82 V56 A32 32 0 0 1 18 56 Z M18 28 H36 M64 28 H82"/>'), "Attracts iron, nickel and cobalt"]
]);

/* ---------- API ---------- */
const unique = a => [...new Set(a)];
const escapeHtml = s => String(s).replace(/[&<>"']/g, c =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function search({ category, subject, query = "" } = {}) {
  const q = query.trim().toLowerCase();
  return items.filter(i =>
    (!category || i.category === category) &&
    (!subject || i.subject === subject) &&
    (!q || (i.name + " " + i.info + " " + i.subject).toLowerCase().includes(q)));
}

function render(item) {
  if (item.type === "svg") return item.value;
  if (item.type === "latex" && root.katex)
    return root.katex.renderToString(item.value, { throwOnError: false });
  return escapeHtml(item.value);
}

export { items, search, render, unique };
export default { items, search, render, unique };