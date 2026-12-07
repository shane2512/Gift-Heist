interface Environment {
  name: string;
  floor: [string, string, string];
  wall: [string, string];
  fixtures: string;
}

export const environments: Environment[] = [
  {
    name: "Toy Workshop",
    floor: ["#2d3952", "#283449", "#344259"],
    wall: ["#3b466b", "#485677"],
    fixtures: `<path fill="#20253b" d="M31 19h106v55H31zM363 19h106v55H363z"/><path fill="#99645d" d="M35 23h98v42H35zm332 0h98v42h-98z"/><path fill="#583e54" d="M35 28h98v13H35zm0 18h98v14H35zm332-18h98v13h-98zm0 18h98v14h-98z"/><path fill="#ed8a78" d="M43 33h9v8h-9zm25 0h9v8h-9zm344 17h11v10h-11z"/><path fill="#b8d68e" d="M104 50h13v10h-13zm270-17h14v8h-14zm64 0h12v8h-12z"/><path fill="#f1c682" d="M49 52h29v8H49zm349-19h13v8h-13z"/>`,
  },
  {
    name: "Gingerbread Kitchen",
    floor: ["#754b53", "#65404c", "#865962"],
    wall: ["#9f625d", "#c7836f"],
    fixtures: `<path fill="#e9b685" d="M24 23h132v9H24zm320 0h132v9H344z"/><path fill="#39273e" d="M36 37h100v44H36z"/><path fill="#9b655d" d="M41 41h90v36H41z"/><path fill="#22243a" d="M49 47h73v22H49z"/><path fill="#eb9667" d="M55 52h61v12H55z"/><path fill="#fff0ae" d="M59 59h16v3H59zm26 0h16v3H85z"/><path fill="#c98770" d="M354 44h109v28H354z"/><path fill="#ffd9a6" d="M354 40h109v9H354z"/><path fill="#9e544c" d="M366 44h17v5h-17zm30 0h17v5h-17zm32 0h17v5h-17z"/><path fill="#d39b76" d="M31 139h80v30H31zm360 0h80v30h-80z"/><path fill="#733f53" d="M31 164h80v7H31zm360 0h80v7h-80z"/><path fill="#f8d59b" d="M59 144h22v14H59zm350 0h23v14h-23z"/><path fill="#df9873" d="M62 147h7v7h-7zm12 3h4v4h-4zm339-3h15v3h-15z"/>`,
  },
  {
    name: "Sleigh Hangar",
    floor: ["#1f4650", "#1d3a49", "#2b5861"],
    wall: ["#305968", "#569283"],
    fixtures: `<path fill="#193245" d="M26 23h126v54H26zm322 0h126v54H348z"/><path fill="#5d9b96" d="M34 30h110v40H34zm322 0h110v40H356z"/><path fill="#c4e9d9" d="M39 35h100v5H39zm322 0h100v5H361z"/><path fill="#365f6f" d="M38 47h102v4H38zm0 10h102v4H38zm322-10h102v4H360zm0 10h102v4H360z"/><path fill="#f2c580" d="M36 126h67v5H36zm0 48h76v5H36zm364-50h65v5h-65zm-13 50h78v5h-78z"/><path fill="#203142" d="M42 142h63v22H42zm351 0h63v22h-63z"/><path fill="#ce6c73" d="M46 138h17v5h35v14H46zm351 0h17v5h35v14h-52z"/><path fill="#bfe8d9" d="M44 160h62v3H44zm350 0h62v3h-62z"/><path fill="#779ea2" d="M89 199h37v3H89zm285 0h37v3h-37z"/>`,
  },
  {
    name: "Snowbound Depot",
    floor: ["#38456e", "#2b365b", "#53628b"],
    wall: ["#4a527c", "#7b88af"],
    fixtures: `<path fill="#283551" d="M30 20h118v59H30zm322 0h118v59H352z"/><path fill="#accbdb" d="M35 25h108v49H35zm322 0h108v49H357z"/><path fill="#e7f3eb" d="M35 61h14v-5h21v4h20v-7h18v4h19v-6h16v23H35zm322 0h14v-5h21v4h20v-7h18v4h19v-6h16v23H357z"/><path fill="#dde5eb" d="M38 163h70v12H38zm354 0h70v12h-70z"/><path fill="#8495a6" d="M53 140h34v23H53zm362 0h34v23h-34z"/><path fill="#ddd3af" d="M67 140h5v22h-5zm362 0h5v22h-5z"/><path fill="#f7fbfa" d="M41 185h5v5h-5zm46 21h5v5h-5zm318-19h5v5h-5zm33 22h5v5h-5z"/>`,
  },
];
