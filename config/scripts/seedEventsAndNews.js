require('../config/env');
const connectDB = require('../config/db');
const Event = require('../models/Event');
const News = require('../models/News');
const Admin = require('../models/Admin');

async function seed() {
    await connectDB();
    const admin = await Admin.findOne({ role: 'super_admin' }) || await Admin.findOne();

    // 1. Seed Events
    const events = [
        {
            title: 'IEPSL Annual General Meeting (AGM) 2026',
            slug: 'iepsl-annual-general-meeting-agm-2026',
            description: 'Annual General Meeting for all esteemed members of the Institute of Environmental Professionals Sri Lanka.',
            content: 'The Annual General Meeting of the Institute of Environmental Professionals Sri Lanka will review the annual report, audited accounts, election of council members, and strategic planning for environmental initiatives.',
            eventType: 'agm',
            category: 'Annual General Meeting',
            startDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
            locationType: 'hybrid',
            venueOrLink: 'BMICH Committee Room B / Zoom Online Link',
            isPaid: false,
            fee: 0,
            maxParticipants: 300,
            certificateAvailable: false,
            status: 'published',
            organizer: 'IEPSL Executive Council',
            createdBy: admin?._id
        },
        {
            title: 'National Webinar on Climate Resilience & EIA Standards',
            slug: 'national-webinar-climate-resilience-eia-standards',
            description: 'Comprehensive webinar discussing updated Environmental Impact Assessment (EIA) protocols and climate adaptation.',
            content: 'Join leading national experts as we explore the integration of climate risk screening into environmental assessments, regulatory compliance, and community mitigation practices in Sri Lanka.',
            eventType: 'webinar',
            category: 'Webinar',
            startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
            locationType: 'online',
            venueOrLink: 'Zoom Meeting (Link sent upon registration)',
            isPaid: false,
            fee: 0,
            maxParticipants: 500,
            certificateAvailable: true,
            status: 'published',
            organizer: 'IEPSL Climate Action Committee',
            speakers: [{ name: 'Dr. Ananda Silva', designation: 'Senior Environmental Scientist', organization: 'IEPSL' }],
            createdBy: admin?._id
        },
        {
            title: 'Executive Masterclass: Carbon Auditing & Corporate ESG Compliance',
            slug: 'executive-masterclass-carbon-auditing-esg-compliance',
            description: 'Intensive paid professional workshop on ISO 14064 corporate GHG accounting, Scope 1-3 auditing, and ESG reporting.',
            content: 'This executive hands-on masterclass equips corporate managers and environmental practitioners with practical tools to conduct organizational carbon footprints, audit supply chains, and fulfill international sustainability disclosures.',
            eventType: 'paid_workshop',
            category: 'Professional Workshop',
            startDate: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000),
            locationType: 'physical',
            venueOrLink: 'Colombo City Hotel Auditorium / Training Center',
            isPaid: true,
            fee: 7500,
            currency: 'LKR',
            maxParticipants: 40,
            certificateAvailable: true,
            status: 'published',
            organizer: 'IEPSL Professional Development Directorate',
            speakers: [{ name: 'Eng. K. Wickramasinghe', designation: 'Lead Carbon Auditor', organization: 'GreenCert International' }],
            createdBy: admin?._id
        },
        {
            title: 'Collaborative Forum: Marine Ecosystem Protection & Plastic Waste Strategy',
            slug: 'collaborative-forum-marine-ecosystem-plastic-waste',
            description: 'Joint symposium co-hosted with regional coastal conservation alliances and maritime environmental authorities.',
            content: 'Collaborative initiative bringing together researchers, policymakers, industry leaders, and civil society to address marine debris, microplastics, and sustainable coastal zone governance.',
            eventType: 'collaborative',
            category: 'Symposium & Forum',
            startDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
            locationType: 'hybrid',
            venueOrLink: 'Auditorium of Central Environmental Authority / Online Broadcast',
            isPaid: false,
            fee: 0,
            maxParticipants: 200,
            certificateAvailable: true,
            status: 'published',
            organizer: 'IEPSL & Coastal Conservation Alliance',
            collaborators: ['Marine Environmental Protection Authority (MEPA)', 'Coastal Conservation Department'],
            createdBy: admin?._id
        }
    ];

    for (const evt of events) {
        const exists = await Event.findOne({ slug: evt.slug });
        if (!exists) {
            await Event.create(evt);
            console.log('Seeded event:', evt.title);
        }
    }

    // 2. Seed News
    const newsArticles = [
        {
            title: 'IEPSL Announces 2026 Strategic Environmental Agenda for Sri Lanka',
            slug: 'iepsl-announces-2026-strategic-environmental-agenda',
            excerpt: 'The Institute launches a landmark strategic blueprint accelerating national decarbonization, biodiversity preservation, and EIA reforms.',
            content: 'The Institute of Environmental Professionals Sri Lanka (IEPSL) today unveiled its comprehensive 2026 Strategic Environmental Roadmap. Developed in close consultation with leading scientists, academic institutions, and international conservation agencies, the agenda focuses on circular economy frameworks, renewable energy transitions, and strengthened environmental licensing standards.',
            category: 'Announcement',
            tags: ['Policy', 'EIA', 'Sustainability', 'IEPSL'],
            publicationDate: new Date(),
            status: 'published',
            isFeatured: true,
            author: admin?._id,
            authorName: 'IEPSL Secretariat'
        },
        {
            title: 'New Guidelines on Industrial Effluent Discharge & Water Quality Monitoring',
            slug: 'new-guidelines-industrial-effluent-discharge-water-quality',
            excerpt: 'Expert committee publishes best practices for industrial wastewater monitoring and automated compliance reporting.',
            content: 'A newly appointed advisory committee under IEPSL has published standardized guidance notes detailing best practices for industrial effluent management. The documentation includes real-time sensor integration protocols and wastewater reuse parameters across manufacturing facilities.',
            category: 'Guidelines',
            tags: ['Water', 'Industrial Compliance', 'Standards'],
            publicationDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
            status: 'published',
            isFeatured: false,
            author: admin?._id,
            authorName: 'Technical Standards Division'
        }
    ];

    for (const art of newsArticles) {
        const exists = await News.findOne({ slug: art.slug });
        if (!exists) {
            await News.create(art);
            console.log('Seeded news:', art.title);
        }
    }

    console.log('Seeding Events and News completed successfully');
    process.exit(0);
}

seed().catch(err => {
    console.error('Error seeding events/news:', err);
    process.exit(1);
});
