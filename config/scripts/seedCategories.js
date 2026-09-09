require('../config/env');
const connectDB = require('../config/db');
const MemberCategory = require('../models/MemberCategory');

async function seed() {
    await connectDB();
    const defaults = [
        { name: 'Member', prefix: 'M', description: 'Standard Full Professional Member' },
        { name: 'Corporate Member', prefix: 'C', description: 'Corporate Organization Member' },
        { name: 'Associate Member', prefix: 'A', description: 'Associate Professional Member' },
        { name: 'Student Member', prefix: 'S', description: 'Undergraduate or Graduate Student Member' },
        { name: 'Fellow Member', prefix: 'F', description: 'Distinguished Fellow Member' }
    ];

    for (const def of defaults) {
        const existing = await MemberCategory.findOne({ name: def.name });
        if (!existing) {
            await MemberCategory.create(def);
            console.log('Created category:', def.name, def.prefix);
        } else if (!existing.prefix) {
            existing.prefix = def.prefix;
            await existing.save();
            console.log('Updated category prefix:', def.name, def.prefix);
        }
    }

    console.log('Seeding categories completed successfully');
    process.exit(0);
}

seed().catch(err => {
    console.error('Error seeding categories:', err);
    process.exit(1);
});
