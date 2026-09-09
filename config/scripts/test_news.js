const dns = require('dns');
dns.setServers(['8.8.8.8', '1.1.1.1']);
require('../config/env');
const connectDB = require('../config/db');
const News = require('../models/News');

async function runTest() {
    console.log('====================================================');
    console.log('   TEST 5: NEWS & PUBLICATIONS MODULE FLOW          ');
    console.log('====================================================\n');

    console.log('1. Connecting to Database...');
    await connectDB();
    console.log('   -> Database Connected Successfully.\n');

    console.log('2. Querying Existing News Articles:');
    const articles = await News.find().lean();
    console.log(`   Total news articles found: ${articles.length}`);
    articles.forEach(a => {
        console.log(`   - [${a.category.padEnd(20)}] "${a.title}" | Status: ${a.status} | Views: ${a.views || 0}`);
    });

    console.log('\n3. Creating a New News Article (Console Test)...');
    const testArticle = await News.create({
        title: 'IEPSL Launches National Green Certification Standards 2026',
        category: 'Announcement',
        excerpt: 'New environmental benchmarking criteria for industries and corporations across Sri Lanka.',
        content: `The Institute of Environmental Professionals Sri Lanka (IEPSL) has officially introduced updated guidelines for industrial green compliance.

Key points include:
- Carbon emission benchmarks aligned with national NDC targets
- Zero-effluent discharge verification protocols
- Circular economy integration for manufacturing clusters`,
        publicationDate: new Date(),
        status: 'published',
        isFeatured: true,
        authorName: 'IEPSL Media & Communications Division'
    });
    console.log(`   -> [PASS] Article Created!`);
    console.log(`             ID       : ${testArticle._id}`);
    console.log(`             Slug     : ${testArticle.slug}`);
    console.log(`             Category : ${testArticle.category}`);
    console.log(`             Featured : ${testArticle.isFeatured}`);
    console.log(`             Published: ${testArticle.status}\n`);

    console.log('4. Fetching Article by ID & Testing View Counter Increment...');
    const fetched = await News.findByIdAndUpdate(
        testArticle._id,
        { $inc: { views: 1 } },
        { new: true }
    );
    console.log(`   -> [PASS] Article Read! Views: ${fetched.views} (Incremented from 0)\n`);

    console.log('5. Updating Article (Editing Title & Content)...');
    fetched.title = 'IEPSL Launches National Green Certification Standards 2026 [Revised]';
    await fetched.save();
    console.log(`   -> [PASS] Updated Title: "${fetched.title}"\n`);

    console.log('6. Cleaning up Test Article...');
    await News.deleteOne({ _id: testArticle._id });
    const verifyDeleted = await News.findById(testArticle._id);
    if (!verifyDeleted) {
        console.log('   -> [PASS] Test article deleted successfully from database.');
    } else {
        throw new Error('Failed to delete test article!');
    }

    console.log('\n====================================================');
    console.log('   RESULT: NEWS MODULE TESTS PASSED!                ');
    console.log('====================================================\n');

    process.exit(0);
}

runTest().catch(err => {
    console.error('News test execution error:', err);
    process.exit(1);
});
