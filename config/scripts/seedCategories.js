require('../config/env');
const connectDB = require('../config/db');
const MemberCategory = require('../models/MemberCategory');

const DEFAULT_CATEGORIES = [
    {
        name: 'Student Member',
        prefix: 'S',
        description: 'Undergraduate or Graduate Student Member',
        annualFee: 2500,
        tier: 1,
        requiresConsecutiveYears: 0
    },
    {
        name: 'Associate Member',
        prefix: 'A',
        description: 'Associate Professional Member',
        annualFee: 4000,
        tier: 2,
        requiresConsecutiveYears: 0
    },
    {
        name: 'Member',
        prefix: 'M',
        description: 'Standard Full Professional Member',
        annualFee: 5000,
        tier: 3,
        requiresConsecutiveYears: 0
    },
    {
        name: 'Chartered Member',
        prefix: 'CH',
        description: 'Chartered Environmental Professional (Requires 3 continuous years of paid membership)',
        annualFee: 7500,
        tier: 4,
        requiresConsecutiveYears: 3
    },
    {
        name: 'Fellow Member',
        prefix: 'F',
        description: 'Distinguished Fellow Member',
        annualFee: 10000,
        tier: 5,
        requiresConsecutiveYears: 0
    },
    {
        name: 'Corporate Member',
        prefix: 'C',
        description: 'Corporate Organization Member',
        annualFee: 15000,
        tier: 6,
        requiresConsecutiveYears: 0
    }
];

async function ensureDefaultCategories() {
    for (const def of DEFAULT_CATEGORIES) {
        const existing = await MemberCategory.findOne({ name: def.name }).lean();
        if (!existing) {
            await MemberCategory.create(def);
            console.log('Created category:', def.name, def.prefix);
        } else {
            const setFields = {};
            if (!existing.prefix) setFields.prefix = def.prefix;
            if (existing.annualFee === undefined || existing.annualFee === null) setFields.annualFee = def.annualFee;
            if (existing.tier === undefined || existing.tier === null) setFields.tier = def.tier;
            if (existing.requiresConsecutiveYears === undefined || existing.requiresConsecutiveYears === null || (def.requiresConsecutiveYears > 0 && existing.requiresConsecutiveYears < def.requiresConsecutiveYears)) {
                setFields.requiresConsecutiveYears = def.requiresConsecutiveYears;
            }
            if (Object.keys(setFields).length > 0) {
                await MemberCategory.updateOne({ _id: existing._id }, { $set: setFields });
                console.log('Updated category defaults:', def.name, setFields);
            }
        }
    }

    // Also ensure any existing Chartered/Charted category (e.g., CEnvP - Charted Env Professional)
    // enforces the 3-continuous-year payment prerequisite and has tier/fee populated.
    const chartedCategories = await MemberCategory.find({ name: /chart/i }).lean();
    for (const cat of chartedCategories) {
        const setFields = {};
        if (!cat.requiresConsecutiveYears || cat.requiresConsecutiveYears < 3) {
            setFields.requiresConsecutiveYears = 3;
        }
        if (cat.tier === undefined || cat.tier === null || cat.tier < 4) {
            setFields.tier = 4;
        }
        if (cat.annualFee === undefined || cat.annualFee === null) {
            setFields.annualFee = 7500;
        }
        if (Object.keys(setFields).length > 0) {
            await MemberCategory.updateOne({ _id: cat._id }, { $set: setFields });
            console.log('Enforced Chartered 3-year rule on:', cat.name, setFields);
        }
    }
}

if (require.main === module) {
    connectDB()
        .then(() => ensureDefaultCategories())
        .then(() => {
            console.log('Seeding categories completed successfully');
            process.exit(0);
        })
        .catch((err) => {
            console.error('Error seeding categories:', err);
            process.exit(1);
        });
}

module.exports = { DEFAULT_CATEGORIES, ensureDefaultCategories };
