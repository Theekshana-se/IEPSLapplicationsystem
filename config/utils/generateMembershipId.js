/**
 * Generate unique membership ID following category-based numbering format:
 * Examples:
 * M-011250 (Member)
 * C-011251 (Corporate Member)
 * A-011252 (Associate Member)
 * S-011253 (Student Member)
 * F-011254 (Fellow Member)
 */
const Member = require('../models/Member');
const MemberCategory = require('../models/MemberCategory');

/**
 * Resolve category prefix
 */
const resolvePrefix = async (categoryIdentifier) => {
    if (!categoryIdentifier) return 'M';

    // If it's an object with prefix property (Mongoose doc, lean doc, or plain object)
    if (categoryIdentifier && typeof categoryIdentifier === 'object') {
        if (categoryIdentifier.prefix) {
            return String(categoryIdentifier.prefix).trim().toUpperCase();
        }
        if (categoryIdentifier.name) {
            return resolvePrefix(categoryIdentifier.name);
        }
        if (categoryIdentifier._id) {
            return resolvePrefix(String(categoryIdentifier._id));
        }
    }

    const str = String(categoryIdentifier).trim();

    // If it's already a 1-3 letter prefix like 'M', 'C', 'A', 'S', 'F'
    if (/^[A-Z]{1,3}$/i.test(str)) {
        return str.toUpperCase();
    }

    // If it's a 24-char ObjectId hex string
    if (/^[0-9a-fA-F]{24}$/.test(str)) {
        try {
            const cat = await MemberCategory.findById(str).lean();
            if (cat && cat.prefix) return cat.prefix.toUpperCase();
        } catch (e) {
            // Ignore search error
        }
    }

    // Try finding by name in MemberCategory collection
    try {
        const catByName = await MemberCategory.findOne({
            name: new RegExp(`^${str}$`, 'i')
        }).lean();
        if (catByName && catByName.prefix) return catByName.prefix.toUpperCase();
    } catch (e) {
        // Ignore search error
    }

    // Try standard category names fallback
    if (/chart/i.test(str)) return 'CH';
    if (/corporate/i.test(str)) return 'C';
    if (/associate/i.test(str)) return 'A';
    if (/student/i.test(str)) return 'S';
    if (/fellow/i.test(str)) return 'F';
    if (/honorary/i.test(str)) return 'H';
    if (/member/i.test(str)) return 'M';

    return 'M';
};

const generateMembershipId = async (categoryIdentifier) => {
    try {
        const prefix = await resolvePrefix(categoryIdentifier);

        // Find all members with IDs starting with prefix (supporting prefix-XXXXXX and legacy prefixXXXXX)
        const regex = new RegExp(`^${prefix}-?(\\d+)`, 'i');
        const existingMembers = await Member.find({
            membershipId: { $regex: regex }
        }).select('membershipId').lean();

        let maxNumber = 0;

        for (const m of existingMembers) {
            if (!m.membershipId) continue;
            const match = m.membershipId.match(new RegExp(`^${prefix}-?(\\d+)`, 'i'));
            if (match && match[1]) {
                const num = parseInt(match[1], 10);
                if (!isNaN(num) && num > maxNumber) {
                    maxNumber = num;
                }
            }
        }

        const nextNumber = maxNumber + 1;
        const paddedNumber = String(nextNumber).padStart(6, '0');

        return `${prefix}-${paddedNumber}`;
    } catch (error) {
        console.error('Error generating membership ID:', error);
        throw error;
    }
};

module.exports = generateMembershipId;

