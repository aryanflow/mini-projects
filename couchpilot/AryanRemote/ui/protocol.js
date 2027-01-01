// Wire format of the TV's UDP remote service (port 10030).
export const KEY = { Up: 19, Down: 20, Left: 21, Right: 22, OK: 23, Back: 4, Home: 3, Menu: 82, Input: 1001,
  "Vol -": 25, "Vol +": 24, Mute: 164, Power: 26, Delete: 67, Enter: 66 };

export const typeChar = (c) => {
  if (c >= "a" && c <= "z") return String(29 + c.charCodeAt(0) - 97);
  if (c >= "0" && c <= "9") return String(7 + Number(c));
  if (c === " ") return "62";
  if (c === "\n") return "66";
  return "key=editText;" + c;
};

export const parseDevice = (m) => {
  if (m.startsWith("tv status")) return null;
  const r = /^(.*?)\s*IP\*:\s*(\d{1,3}(?:\.\d{1,3}){3})/.exec(m);
  return r ? { name: r[1].trim(), ip: r[2] } : null;
};

export const parseApps = (m, phoneIp) => {
  const r = /^(?:([\d.]+)&)?ap(?:ps|\*s)=([\s\S]*)$/.exec(m);
  if (!r || (r[1] && r[1] !== phoneIp)) return null;
  try {
    // The TV ends its list with a stray comma.
    const list = JSON.parse(r[2].trim().replace(/,\s*\]$/, "]")).filter((a) => a && a.name && a.pkg);
    // The TV lists a phone build of Netflix next to the TV build; keep the TV one.
    const tvNetflix = list.some((a) => a.pkg === "com.netflix.ninja");
    return list.filter((a) => !(tvNetflix && a.pkg === "com.netflix.mediaclient"));
  } catch (e) { return null; }
};
