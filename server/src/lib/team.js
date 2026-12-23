// Group project: turns the team list from the project form into stored member entries,
// keeping existing links/invitations and protecting each confirmed member's own statement.
const User = require("../models/User");
const { normalise } = require("./validate");

const idOf = (v) => (v ? String(v._id || v) : "");

/** Email shown to people who can edit the team (never to the public). */
function memberEmail(m) {
  return (m.user && m.user.email) || m.inviteEmail || "";
}

/**
 * @param {Array} input     members from validateMembers(): { name, email, role, contribution, evidence }
 * @param {Array} existing  current stored members (populated with user name/email) or []
 * @param {object} actor    the logged-in user saving the form
 * @param {object} owner    the project owner (User document)
 */
async function buildTeam(input, existing, actor, owner) {
  const previous = existing.map((m) => (m.toObject ? m.toObject() : { ...m }));
  const used = new Set();

  // Accounts for any newly entered invite emails (one query).
  const emails = [...new Set(input.map((m) => m.email).filter(Boolean))];
  const accounts = emails.length ? await User.find({ email: { $in: emails } }).select("name email") : [];
  const accountByEmail = new Map(accounts.map((u) => [u.email, u]));

  const findPrevious = (m) => {
    const byEmail = m.email && previous.findIndex((p, i) => !used.has(i) && memberEmail(p) === m.email);
    if (m.email && byEmail >= 0) return byEmail;
    return previous.findIndex((p, i) => !used.has(i) && normalise(p.name) === normalise(m.name) && (!m.email || !memberEmail(p)));
  };

  return input.map((m) => {
    const idx = findPrevious(m);
    const prev = idx >= 0 ? previous[idx] : null;
    if (idx >= 0) used.add(idx);

    // A confirmed member keeps their link; only they may change their own statement.
    if (prev && prev.status === "accepted" && prev.user) {
      const self = idOf(prev.user) === idOf(actor);
      return {
        name: m.name,
        user: idOf(prev.user),
        inviteEmail: "",
        status: "accepted",
        role: m.role,
        contribution: self ? m.contribution : prev.contribution,
        evidence: self ? m.evidence : prev.evidence
      };
    }

    const base = { name: m.name, role: m.role, contribution: m.contribution, evidence: m.evidence };
    const email = m.email || (prev ? memberEmail(prev) : "");

    // The person saving the form (or the owner) listing themselves is confirmed straight away.
    const selfAccount = [actor, owner].find((u) => u && ((email && u.email === email) || (!email && normalise(u.name) === normalise(m.name))));
    if (selfAccount) return { ...base, user: idOf(selfAccount), inviteEmail: "", status: "accepted" };

    if (email) {
      // Invitation: linked now if the account exists, otherwise when someone registers with that email.
      const account = accountByEmail.get(email) || (prev && prev.user && memberEmail(prev) === email ? prev.user : null);
      return { ...base, user: account ? idOf(account) : null, inviteEmail: email, status: "invited" };
    }
    return { ...base, user: null, inviteEmail: "", status: "listed" };
  });
}

module.exports = { buildTeam, memberEmail };
