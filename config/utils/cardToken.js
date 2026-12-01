const crypto = require('crypto');

function generateCardShareToken() {
  return crypto.randomBytes(16).toString('hex');
}

async function ensureMemberCardShareToken(member) {
  if (!member) {
    return null;
  }

  if (!member.cardShareToken && member.membershipId) {
    member.cardShareToken = generateCardShareToken();
    await member.save();
  }

  return member.cardShareToken || null;
}

module.exports = {
  generateCardShareToken,
  ensureMemberCardShareToken
};
