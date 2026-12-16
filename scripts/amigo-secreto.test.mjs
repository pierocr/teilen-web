import test from "node:test";
import assert from "node:assert/strict";
import { draw } from "../src/lib/amigo-secreto/draw.ts";

test("10.000 sorteos con exclusiones bidireccionales", () => {
  for (let k = 0; k < 10000; k++) {
    const size = 4 + k % 25;
    const pairs = [[0, 1], [2, 3]];
    if (size > 5) pairs.push([1, 4], [0, 5]);
    const result = draw(size, pairs);
    assert.equal(new Set(result).size, size);
    for (let i = 0; i < size; i++) {
      assert.ok(result[i] >= 0 && result[i] < size && result[i] !== i);
    }
    for (const [a, b] of pairs) {
      assert.notEqual(result[a], b);
      assert.notEqual(result[b], a);
    }
  }
});

test("límites y grupos imposibles incluso con candidatos individuales", () => {
  assert.deepEqual(draw(2, []), [1, 0]);
  assert.equal(draw(3, [[0, 1]]), null);
  assert.equal(draw(4, [[0, 1], [0, 2], [1, 2]]), null);
  assert.equal(draw(100, []).length, 100);
});

test("horas de Santiago con verano, invierno y cambios de hora", async () => {
  const { eventInstant } = await import("../src/lib/amigo-secreto/model.ts");
  assert.equal(eventInstant("2026-12-24", "20:30"), "2026-12-24T23:30:00.000Z");
  assert.equal(eventInstant("2026-06-15", "20:30"), "2026-06-16T00:30:00.000Z");
  assert.equal(eventInstant("2026-09-06", "00:30"), null);
  assert.equal(eventInstant("2026-04-04", "23:30"), null);
});

test("15 participantes, sin destinatarios repetidos ni autoasignaciones en 10.000 sorteos", () => {
  for (let iteration = 0; iteration < 10000; iteration++) {
    const recipients = draw(15, []);
    assert.equal(recipients.length, 15);
    assert.equal(new Set(recipients).size, 15);
    for (let i = 0; i < 15; i++) {
      assert.ok(recipients.includes(i));
      assert.notEqual(recipients[i], i);
    }
  }
});

test("cada mensaje personal contiene un solo enlace y su código, y la portada no incluye códigos", async () => {
  const { invitationMessage } = await import("../src/lib/amigo-secreto/invitation.ts");
  const base = "https://www.teilen.cl/amigo-secreto?v=luna#";
  for (let i = 0; i < 15; i++) {
    const code = String(3100 + i);
    const name = "Persona " + (i + 1);
    const url = base + "a".repeat(41) + String(i).padStart(2, "0");
    const message = invitationMessage(name, url, code);
    assert.ok(message.includes(name));
    assert.equal(message.split(code).length, 2);
    assert.deepEqual(message.match(/https:\/\/\S+/g), [url]);
    assert.ok(!url.includes(code));
  }
  assert.doesNotMatch(invitationMessage("Portada del grupo", base + "b".repeat(43)), /código|\d{4}/i);
});
