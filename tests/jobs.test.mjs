// The jobs collector on saved board responses (no network): required fields, early-career only, labels, duplicates, expiry.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { normalize, build, season, closeDate } from "../tools/collect-jobs.mjs";
const match = JSON.parse(fs.readFileSync(new URL("../data/careers-match.json", import.meta.url), "utf8"));
const roles = new Set(JSON.parse(fs.readFileSync(new URL("../data/careers-index.json", import.meta.url), "utf8")).profiles.map(p => p.id));
const desc = "<p>Responsibilities: write positioning and messaging for product launches, run competitive analysis, build sales enablement decks, work with product managers on go-to-market.</p>";
const gh = { jobs: [
  { id: 1, title: "Product Marketing Intern (Summer 2027)", location: { name: "New York, NY" }, absolute_url: "https://job-boards.greenhouse.io/demo/jobs/1", content: desc, first_published: "2026-11-01T00:00:00Z" },
  { id: 2, title: "Product Marketing Intern (Summer 2027)", location: { name: "New York, NY" }, absolute_url: "https://job-boards.greenhouse.io/demo/jobs/2", content: desc },
  { id: 3, title: "Senior Product Marketing Manager", location: { name: "New York, NY" }, absolute_url: "https://job-boards.greenhouse.io/demo/jobs/3", content: desc },
  { id: 4, title: "", location: { name: "Remote" }, absolute_url: "https://job-boards.greenhouse.io/demo/jobs/4", content: desc },
  { id: 5, title: "Product Marketing Intern", location: { name: "Remote" }, absolute_url: "https://job-boards.greenhouse.io/demo/jobs/5", content: desc + "<p>Apply by January 5, 2026.</p>" }] };
const lv = [{ id: "a", text: "Associate Product Marketing Manager, New Grad", categories: { location: "Remote" }, hostedUrl: "https://jobs.lever.co/demo/a", descriptionPlain: desc.replace(/<[^>]+>/g, ""), createdAt: 1767225600000 }];
test("collector keeps complete early-career jobs with a real app role, drops the rest", () => {
  const rows = [...normalize({ company: "Demo", ats: "greenhouse", token: "demo" }, gh), ...normalize({ company: "Demo", ats: "lever", token: "demo" }, lv)];
  const { jobs, skipped } = build(rows, match, "2026-12-06");
  assert.equal(jobs.length, 2, JSON.stringify(jobs.map(j => j.title)));
  assert.deepEqual(skipped, { missing: 1, notEarly: 1, unclassified: 0, duplicate: 1, closed: 1 });
  for (const j of jobs) {
    for (const k of ["title", "company", "location", "role", "season", "apply", "source", "added"]) assert.ok(j[k], k);
    assert.ok(roles.has(j.role), j.role);
    assert.equal(j.role, "brand.product_marketing");
  }
  assert.equal(jobs[0].season, "Summer 2027");
  assert.equal(jobs[0].opens, "2026-11-01");
});
test("season and deadline parsing", () => {
  assert.equal(season("Software Engineer Intern", ""), "Internship (season not stated)");
  assert.equal(season("Analyst, New Grad", ""), "Full-time (entry level)");
  assert.equal(season("Fall '27 Co-op", ""), "Fall 2027");
  assert.equal(closeDate("Deadline: 2027-03-15"), "2027-03-15");
  assert.equal(closeDate("no date here"), null);
});
