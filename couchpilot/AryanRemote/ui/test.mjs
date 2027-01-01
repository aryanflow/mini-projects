import assert from "node:assert/strict";
import { typeChar, parseDevice, parseApps } from "./protocol.js";
assert.equal(typeChar("a"), "29"); assert.equal(typeChar("0"), "7"); assert.equal(typeChar("A"), "key=editText;A");
assert.deepEqual(parseDevice("AryanTV   IP*: 192.168.0.104"), { name: "AryanTV", ip: "192.168.0.104" });
assert.equal(parseDevice("tv status=disonline&AryanTV   IP*: 192.168.0.104"), null);
const m = '10.0.0.2&ap*s=[{"name":"Netflix","pkg":"com.netflix.mediaclient"},{"name":"Netflix","pkg":"com.netflix.ninja"},]';
assert.deepEqual(parseApps(m, "10.0.0.2").map((a) => a.pkg), ["com.netflix.ninja"]);
assert.equal(parseApps(m, "10.0.0.3"), null);
console.log("protocol tests passed");
