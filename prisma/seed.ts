/**
 * npm run db:seed          → accounts, settings and sample content (safe to re-run; never duplicates)
 * npm run db:seed -- --demo → also fills EMIS with demo students, staff, attendance, an exam and marks
 */
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import slugify from 'slugify';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { bsString } from '../src/shared/bs';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
const DEMO = process.argv.includes('--demo');

const slug = (t: string) => slugify(t, { lower: true, strict: true }).slice(0, 60);
const hash = (p: string) => bcrypt.hash(p, 10);

/** Deterministic pseudo-random so demo data is the same on every machine */
let seed = 42;
const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
const pickOne = <T,>(list: readonly T[]) => list[Math.floor(rand() * list.length)];

/**
 * Placeholder images (not on Cloudinary, so publicId is empty and nothing is ever deleted there).
 * picsum.photos returns the same random photo for the same seed word; randomuser.me gives portraits.
 */
const img = (key: string, w = 1200, h = 800) => ({
  url: `https://picsum.photos/seed/salhesh-${key}/${w}/${h}`, publicId: '', resourceType: 'image', originalName: `${key}.jpg`,
});
const person = (gender: 'male' | 'female' | 'other', n: number) => ({
  url: `https://randomuser.me/api/portraits/${gender === 'female' ? 'women' : 'men'}/${n % 100}.jpg`,
  publicId: '', resourceType: 'image', originalName: `portrait-${n}.jpg`,
});
const pdf = (name: string) => ({
  url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
  publicId: '', resourceType: 'raw', originalName: `${slug(name)}.pdf`,
});
const daysAgo = (d: number) => new Date(Date.now() - d * 24 * 3600 * 1000);

/** Only the fields that are still empty on the existing row — admin edits are never overwritten */
const isEmpty = (v: unknown) => v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length);
const fill = <W extends object>(row: object, want: W): Partial<W> => Object.fromEntries(
  Object.entries(want).filter(([k, v]) => v !== undefined && isEmpty((row as Record<string, unknown>)[k])),
) as Partial<W>;
const changed = (patch: object) => Object.keys(patch).length > 0;

async function account(email: string, data: { name: string; password: string; role: 'admin' | 'editor' | 'emis' | 'department' | 'teacher'; departmentId?: string; staffId?: string }) {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) { console.log(`  account exists   ${email}`); return existing; }
  const user = await prisma.user.create({
    data: { email, name: data.name, role: data.role, password: await hash(data.password), departmentId: data.departmentId, staffId: data.staffId },
  });
  console.log(`  account created  ${email} / ${data.password}  (${data.role})`);
  return user;
}

async function main() {
  console.log('Seeding…');

  /* ---------- settings ---------- */
  const site = await prisma.setting.upsert({ where: { id: 'site' }, update: {}, create: { id: 'site' } });
  const sitePatch = fill(site, {
      facebook: 'https://www.facebook.com/profile.php?id=61557695974705',
      youtube: 'https://www.youtube.com/',
      established: '2062 BS (2005 AD)',
      phone: '033-560123',
      altPhone: '9852812345',
      email: 'info@salheshcampus.edu.np',
      poBox: '12, Lahan',
      panNo: '601234567',
      mapEmbed: 'https://maps.google.com/maps?q=Lahan%2C%20Siraha%2C%20Nepal&z=14&output=embed',
      chiefName: 'Dr. Ram Prasad Yadav',
      chiefPhoto: person('male', 32),
      chiefMessage:
        'Dear students, parents and well-wishers, welcome to Salhesh Campus. For nearly two decades this campus '
        + 'has stood for one simple promise: that a young person from Lahan and the villages around it can get a '
        + 'quality university education without leaving home.\n\n'
        + 'Our teachers are committed, our fees are affordable, and our doors are open to every student who is '
        + 'ready to work hard — regardless of caste, gender or background. We are steadily improving our library, '
        + 'laboratories and ICT facilities, and we now offer results, notices and documents online.\n\n'
        + 'I invite you to visit the campus, meet our faculty and see for yourself. Together, let us build a '
        + 'brighter future for Madhesh.',
      admissionText: 'Admissions for the 2083 session are open for +2, Bachelor and Master programs. Limited seats — visit the campus office or call us today.',
      admissionSteps: [
        { title: 'Choose a program', text: 'Browse our +2, Bachelor and Master programs and check the eligibility.' },
        { title: 'Get the form', text: 'Collect the admission form from the campus office or the Downloads page.' },
        { title: 'Submit documents', text: 'Hand in the form with mark sheets, character certificate, citizenship copy and 2 photos.' },
        { title: 'Get enrolled', text: 'Pay the admission fee at the accounts section and receive your student ID card.' },
      ],
      reasons: [
        { icon: 'shield', title: 'TU affiliated', text: 'Degrees recognised across Nepal and abroad, following the Tribhuvan University curriculum.' },
        { icon: 'teacher', title: 'Experienced faculty', text: 'Over 40 qualified teachers who know their students by name and follow their progress.' },
        { icon: 'book', title: 'Library and labs', text: 'A library of 8,000+ books, plus science and computer labs for hands-on learning.' },
        { icon: 'award', title: 'Scholarships', text: 'Merit, need-based, Dalit, Janajati, disabled and female student scholarships every year.' },
        { icon: 'wallet', title: 'Affordable fees', text: 'Quality higher education close to home, at a fee families in Siraha can manage.' },
        { icon: 'laptop', title: 'Online services', text: 'Check results, notices and download forms online, any time.' },
      ],
      testimonials: [
        { name: 'Sunita Kumari Mandal', role: 'B.Ed. graduate, 2079 batch — now a teacher', quote: 'The teachers here treated every student like family. I got my B.Ed. without leaving Lahan, and today I teach at a secondary school in my own village.', photo: person('female', 44) },
        { name: 'Rajesh Kumar Sah', role: 'BBS graduate, 2078 batch', quote: 'Affordable fees and practical teaching made all the difference. The accounts and computer classes helped me land a job at a bank in Lahan.', photo: person('male', 51) },
        { name: 'Priya Chaudhary', role: '+2 Science, 2080 batch', quote: 'The lab classes and the support from teachers before board exams gave me the confidence to score well and continue my studies.', photo: person('female', 68) },
      ],
      introduction:
        'Salhesh Campus is a community campus in Lahan Municipality, Siraha district, in Madhesh Province. '
        + 'It was established to bring affordable, quality higher education within reach of students from the '
        + 'surrounding rural communities, and today runs programs from the higher secondary (+2) level through '
        + 'to bachelor degrees. Our purpose is simple: a student from Lahan should not have to leave home to '
        + 'get a university education.',
      vision: 'To grow into a leading community campus in Madhesh Province through quality teaching, applied '
        + 'research and service to the community around us.',
      mission: 'Widen access to affordable and inclusive higher education.\n'
        + 'Keep teaching practical, hands-on and technology-friendly.\n'
        + 'Prepare graduates who are skilled, disciplined and accountable to their community.\n'
        + 'Invest continuously in the capacity of our faculty and staff.',
      stats: [
        { label: 'Years of educational service', value: '20+' },
        { label: 'Faculty and staff', value: '40+' },
        { label: 'Students', value: '1200+' },
        { label: 'Alumni', value: '5000+' },
      ],
  });
  if (changed(sitePatch)) await prisma.setting.update({ where: { id: 'site' }, data: sitePatch });

  /* ---------- departments ---------- */
  const deptTitles: [string, 'academic' | 'administrative', string, string][] = [
    ['Faculty of Education', 'academic', 'Mr. Shiv Narayan Yadav', 'Prepares the next generation of school teachers through +2 Education, B.Ed. and M.Ed. programs.'],
    ['Faculty of Science and Technology', 'academic', 'Mr. Binod Kumar Jha', 'Runs the +2 Science program with physics, chemistry and biology laboratories.'],
    ['Faculty of Management', 'academic', 'Mrs. Kalpana Karki', 'Offers +2 Management, BBS and MBS with a focus on accounting, finance and entrepreneurship.'],
    ['Department of Humanities and Languages', 'academic', 'Mr. Ram Narayan Sah', 'Teaches English, Nepali, Maithili, sociology and rural development, and runs the BA program.'],
    ['Administration Section', 'administrative', 'Mr. Mohan Ram', 'Handles admissions, student records, certificates and general correspondence.'],
    ['Accounts Section', 'administrative', 'Mrs. Gita Chaudhary', 'Collects fees, issues receipts and manages the campus budget.'],
    ['Library', 'administrative', 'Mr. Dinesh Mandal', 'More than 8,000 books, journals and past question papers, open 7 AM to 5 PM.'],
    ['Examination Section', 'administrative', 'Mr. Sanjay Paswan', 'Manages internal examinations, TU exam forms, admit cards and results.'],
  ];
  const depts: Record<string, string> = {};
  for (const [i, [title, kind, head, description]] of deptTitles.entries()) {
    const d = await prisma.department.upsert({
      where: { title }, update: {}, create: { title, kind, head, description, slug: slug(title), order: i + 1 },
    });
    const patch = fill(d, { head, description });
    if (changed(patch)) await prisma.department.update({ where: { id: d.id }, data: patch });
    depts[title] = d.id;
  }
  const hum = depts['Department of Humanities and Languages'];
  const edu = depts['Faculty of Education'];
  const sci = depts['Faculty of Science and Technology'];
  const mgmt = depts['Faculty of Management'];

  /* ---------- programs ---------- */
  const programDefs = [
    { title: 'Higher Secondary (+2) Science', code: 'PLUS2-SCI', level: '+2', faculty: 'Science', departmentId: sci, system: 'annual' as const, totalTerms: 2, duration: '2 years', summary: 'Physics, chemistry, biology and mathematics at the +2 level.' },
    { title: 'Higher Secondary (+2) Management', code: 'PLUS2-MGMT', level: '+2', faculty: 'Management', departmentId: mgmt, system: 'annual' as const, totalTerms: 2, duration: '2 years', summary: 'Accountancy, economics and business studies at the +2 level.' },
    { title: 'Higher Secondary (+2) Education', code: 'PLUS2-EDU', level: '+2', faculty: 'Education', departmentId: edu, system: 'annual' as const, totalTerms: 2, duration: '2 years', summary: 'A foundation for students heading towards the teaching profession.' },
    { title: 'Bachelor of Education (B.Ed. General)', code: 'BED', level: 'Bachelor', faculty: 'Education', departmentId: edu, system: 'annual' as const, totalTerms: 4, duration: '4 years', eligibility: '+2 or equivalent', summary: 'A four-year degree that prepares school teachers.' },
    { title: 'Bachelor of Education (B.Ed. Science)', code: 'BED-SCI', level: 'Bachelor', faculty: 'Education', departmentId: edu, system: 'annual' as const, totalTerms: 4, duration: '4 years', eligibility: '+2 Science', summary: 'A bachelor degree for future science teachers.' },
    { title: 'Bachelor of Business Studies (BBS)', code: 'BBS', level: 'Bachelor', faculty: 'Management', departmentId: mgmt, system: 'annual' as const, totalTerms: 4, duration: '4 years', eligibility: '+2 or equivalent', summary: 'Accounting, finance, marketing and management for a career in business and banking.' },
    { title: 'Bachelor of Arts (BA)', code: 'BA', level: 'Bachelor', faculty: 'Humanities', departmentId: hum, system: 'annual' as const, totalTerms: 3, duration: '3 years', eligibility: '+2 or equivalent', summary: 'English, Nepali, sociology and rural development in a flexible three-year degree.' },
    { title: 'Master of Education (M.Ed.)', code: 'MED', level: 'Master', faculty: 'Education', departmentId: edu, system: 'semester' as const, totalTerms: 4, duration: '2 years', eligibility: 'B.Ed. or equivalent bachelor degree', summary: 'Advanced study in education, curriculum and research for teachers and school leaders.' },
    { title: 'Master of Business Studies (MBS)', code: 'MBS', level: 'Master', faculty: 'Management', departmentId: mgmt, system: 'semester' as const, totalTerms: 4, duration: '2 years', eligibility: 'BBS or equivalent bachelor degree', summary: 'A two-year master degree in finance, accounting and business research.' },
  ];
  const programExtras: Record<string, { seats: string; fee: string; eligibility: string }> = {
    'PLUS2-SCI': { seats: '48', fee: 'NPR 35,000 per year', eligibility: 'SEE with GPA 2.0+ and C+ in Science and Maths' },
    'PLUS2-MGMT': { seats: '96', fee: 'NPR 18,000 per year', eligibility: 'SEE with GPA 1.6+' },
    'PLUS2-EDU': { seats: '48', fee: 'NPR 15,000 per year', eligibility: 'SEE with GPA 1.6+' },
    BED: { seats: '120', fee: 'NPR 14,000 per year', eligibility: '+2 or equivalent' },
    'BED-SCI': { seats: '40', fee: 'NPR 16,000 per year', eligibility: '+2 Science' },
    BBS: { seats: '120', fee: 'NPR 15,000 per year', eligibility: '+2 or equivalent' },
    BA: { seats: '80', fee: 'NPR 12,000 per year', eligibility: '+2 or equivalent' },
    MED: { seats: '40', fee: 'NPR 22,000 per semester', eligibility: 'B.Ed. or equivalent bachelor degree' },
    MBS: { seats: '40', fee: 'NPR 24,000 per semester', eligibility: 'BBS or equivalent bachelor degree' },
  };
  const programs: Record<string, string> = {};
  for (const [i, p] of programDefs.entries()) {
    const extra = programExtras[p.code];
    const description = `${p.summary}\n\nThe program follows the Tribhuvan University curriculum and is taught by experienced faculty `
      + `of the ${p.faculty} stream. Classes run in the morning shift, with tutorials, practical sessions and internal `
      + `examinations every term.\n\nEligibility: ${extra.eligibility}. Seats: ${extra.seats}. Fee: ${extra.fee}.`;
    const existing = await prisma.program.findFirst({ where: { code: p.code } });
    const row = existing ?? await prisma.program.create({ data: { ...p, ...extra, description, slug: slug(p.title), order: i + 1 } });
    const patch = fill(row, { ...extra, description, summary: p.summary, cover: img(`program-${p.code}`) });
    if (changed(patch)) await prisma.program.update({ where: { id: row.id }, data: patch });
    programs[p.code] = row.id;
  }

  /* ---------- website content (missing items are added, empty images filled) ---------- */
  const slides = [
    { title: 'Welcome to Salhesh Campus', caption: 'Lahan-08, Siraha · A community campus affiliated to Tribhuvan University', linkUrl: '/about', linkLabel: 'About the campus' },
    { title: 'Admissions open for 2083', caption: '+2, Bachelor and Master programs — limited seats, apply today', linkUrl: '/programs', linkLabel: 'View programs' },
    { title: 'Affordable fees, quality teaching', caption: 'Experienced faculty, a growing library and modern labs, right here in Lahan', linkUrl: '/faculty', linkLabel: 'Meet our faculty' },
  ];
  // the first seed used this title for slide 2
  await prisma.slide.updateMany({ where: { title: 'Admissions are open' }, data: { title: slides[1].title, caption: slides[1].caption } });
  for (const [i, s] of slides.entries()) {
    const row = await prisma.slide.findFirst({ where: { title: s.title } })
      ?? await prisma.slide.create({ data: { ...s, order: i + 1 } });
    const patch = fill(row, { image: img(`slide-${i + 1}`, 1800, 900), linkUrl: s.linkUrl, linkLabel: s.linkLabel });
    if (changed(patch)) await prisma.slide.update({ where: { id: row.id }, data: patch });
  }

  const notices = [
    { title: 'Admissions open for the current academic session', category: 'Admission' as const, pinned: true, days: 2, cover: true, attach: 'Admission form',
      body: 'Admissions are now open for all +2, Bachelor and Master level programs for the 2083 session. Application forms are available at the campus office and on the Downloads page.\n\nRequired documents: mark sheets and character certificate of the previous level, citizenship or birth certificate copy, and two passport-size photos.\n\nThe last date for submitting forms is the 30th of Asar. Limited seats are available in each program.' },
    { title: 'Examination application forms', category: 'Examination' as const, days: 5,
      body: 'Students of B.Ed., BBS and BA (all years) must submit their Tribhuvan University examination application forms at the Examination Section within the announced deadline. Late forms will be accepted with a double fee only until the second deadline.' },
    { title: 'Scholarship applications invited', category: 'Scholarship' as const, days: 9, cover: true,
      body: 'Applications are invited from Dalit, Janajati, disabled, female and economically disadvantaged students for the current scholarship round. Submit the application with supporting documents to the Administration Section.' },
    { title: 'First terminal examination results published', category: 'Result' as const, days: 12,
      body: 'Results of the First Terminal Examination 2082 for B.Ed. first year are now published. Students can check their results online on the Results page using their student ID and date of birth.' },
    { title: 'Campus closed for Chhath festival', category: 'General' as const, days: 16,
      body: 'The campus will remain closed for the Chhath festival. Regular classes will resume after the holiday. We wish everyone a happy and safe Chhath.' },
    { title: 'Vacancy: part-time lecturer in Mathematics', category: 'Career' as const, days: 21, attach: 'Vacancy notice',
      body: 'Salhesh Campus invites applications from qualified candidates (Master degree in Mathematics with at least second division) for the post of part-time lecturer. Submit your CV and copies of certificates to the Administration Section within 15 days.' },
    { title: 'Orientation programme for new +2 students', category: 'General' as const, days: 27, cover: true,
      body: 'All newly admitted +2 students and their guardians are invited to the orientation programme in the campus hall. Attendance is compulsory for students.' },
    { title: 'Library membership renewal', category: 'General' as const, days: 34,
      body: 'All students must renew their library cards for the new session. Bring your student ID card and one passport-size photo to the library counter.' },
  ];
  for (const [i, n] of notices.entries()) {
    const { days, cover, attach, ...data } = n;
    const s = `${slug(n.title)}-seed`;
    const row = await prisma.notice.findUnique({ where: { slug: s } })
      ?? await prisma.notice.create({ data: { ...data, slug: s, publishedAt: daysAgo(days) } });
    const patch = fill(row, {
      cover: cover ? img(`notice-${i + 1}`) : undefined,
      attachments: attach ? [pdf(attach)] : undefined,
    });
    if (changed(patch)) await prisma.notice.update({ where: { id: row.id }, data: patch });
  }

  const posts = [
    { type: 'news' as const, days: 3, title: 'Campus launches its new website', summary: 'Notices, events and results are now available online.',
      body: 'Salhesh Campus has launched its new website. Students and parents can now read notices, check exam results, download forms and follow campus news online, from anywhere.\n\nThe website is managed from the campus EMIS, so the information is always up to date.' },
    { type: 'news' as const, days: 11, title: 'New computer lab inaugurated', summary: 'Thirty new computers with internet access for students of all levels.',
      body: 'A new computer lab with thirty computers and high-speed internet was inaugurated by the Campus Chief. The lab will be used for Computer Education classes and is open to all students for practice in the afternoon.' },
    { type: 'news' as const, days: 19, title: 'B.Ed. students excel in TU board examinations', summary: 'Our pass rate rises above the national average for the third year in a row.',
      body: 'Students of Salhesh Campus achieved an excellent pass rate in the latest Tribhuvan University B.Ed. examinations, well above the national average. The campus congratulates the students and thanks the faculty for their dedication.' },
    { type: 'news' as const, days: 30, title: 'Tree plantation drive on campus', summary: 'Students and staff planted over 200 saplings around the campus.',
      body: 'As part of World Environment Day, students, teachers and staff planted over 200 saplings around the campus grounds and along the Lahan road. The eco-club will look after the plants throughout the year.' },
    { type: 'event' as const, days: 1, eventIn: 14, venue: 'Campus grounds', title: 'Annual day and talent showcase', summary: 'A cultural programme and talent showcase by our students.',
      body: 'Join us for the annual day celebration with music, dance, drama and a talent showcase by students of all levels, followed by the prize distribution ceremony.' },
    { type: 'event' as const, days: 4, eventIn: 21, venue: 'Campus hall', title: 'Career counselling seminar', summary: 'Guidance on higher studies, Lok Sewa and banking careers.',
      body: 'A half-day seminar for final-year students on career options after graduation, including Lok Sewa preparation, teaching licence, banking and further studies.' },
    { type: 'event' as const, days: 6, eventIn: 30, venue: 'Lahan stadium', title: 'Inter-college sports week', summary: 'Football, volleyball, athletics and chess with colleges from Siraha.',
      body: 'Salhesh Campus hosts the inter-college sports week with teams from colleges across Siraha district. Students interested in joining the campus teams should register with the sports coordinator.' },
    { type: 'event' as const, days: 8, eventIn: 45, venue: 'Campus hall', title: 'Free health camp', summary: 'Free check-ups for students and the local community.',
      body: 'In collaboration with the Lahan hospital, the campus will organise a free health camp with general check-ups, eye tests and blood group testing for students and community members.' },
  ];
  for (const [i, p] of posts.entries()) {
    const { days, eventIn, ...data } = p as typeof p & { eventIn?: number };
    const s = slug(p.title);
    const eventDate = eventIn ? new Date(Date.now() + eventIn * 24 * 3600 * 1000) : undefined;
    const row = await prisma.post.findUnique({ where: { slug: s } })
      ?? await prisma.post.create({ data: { ...data, slug: s, eventDate, publishedAt: daysAgo(days) } });
    const patch = fill(row, { cover: img(`post-${i + 1}`), body: data.body, eventDate });
    if (changed(patch)) await prisma.post.update({ where: { id: row.id }, data: patch });
  }

  const gallery: [string, string][] = [
    ['Main building', 'Campus'], ['Campus garden', 'Campus'], ['Library reading room', 'Facilities'],
    ['Computer lab', 'Facilities'], ['Science laboratory', 'Facilities'], ['Classroom session', 'Academics'],
    ['Annual day dance', 'Events'], ['Prize distribution', 'Events'], ['Sports week', 'Sports'],
    ['Football final', 'Sports'], ['Tree plantation', 'Community'], ['Graduation day', 'Events'],
  ];
  for (const [i, [title, album]] of gallery.entries()) {
    const row = await prisma.galleryItem.findFirst({ where: { title } })
      ?? await prisma.galleryItem.create({ data: { title, album, order: i + 1 } });
    const patch = fill(row, { image: img(`gallery-${i + 1}`, 1000, 750) });
    if (changed(patch)) await prisma.galleryItem.update({ where: { id: row.id }, data: patch });
  }

  const downloads: [string, string][] = [
    ['Admission application form', 'Forms'], ['Academic calendar', 'Notices'], ['Scholarship application form', 'Forms'],
    ['Character certificate request form', 'Forms'], ['B.Ed. syllabus (TU)', 'Syllabus'], ['BBS syllabus (TU)', 'Syllabus'],
    ['Fee structure 2083', 'Notices'], ['Library rules', 'Rules'],
  ];
  for (const [i, [title, category]] of downloads.entries()) {
    const row = await prisma.download.findFirst({ where: { title } })
      ?? await prisma.download.create({ data: { title, category, order: i + 1 } });
    const patch = fill(row, { file: pdf(title) });
    if (changed(patch)) await prisma.download.update({ where: { id: row.id }, data: patch });
  }

  if (!(await prisma.popup.count())) {
    await prisma.popup.create({
      data: {
        title: 'Admissions open for 2083', image: img('popup-admission', 800, 1000), linkUrl: '/programs', buttonLabel: 'View programs',
        startsAt: daysAgo(1), endsAt: new Date(Date.now() + 60 * 24 * 3600 * 1000),
      },
    });
  }

  const messages = [
    { name: 'Anil Yadav', email: 'anil.yadav@example.com', phone: '9812345678', subject: 'BBS admission fee', body: 'Namaste, I passed +2 Management this year. What is the total fee for BBS first year and when do classes start?', read: false },
    { name: 'Rekha Sah', email: 'rekha.sah@example.com', phone: '9807654321', subject: 'Transcript request', body: 'I graduated in B.Ed. in 2078. How can I get my transcript and character certificate?', read: true },
  ];
  for (const m of messages) {
    if (!(await prisma.message.findFirst({ where: { subject: m.subject } }))) await prisma.message.create({ data: m });
  }

  /* ---------- academic year ---------- */
  const year = await prisma.academicYear.upsert({
    where: { name: '2082/83' },
    update: {},
    create: { name: '2082/83', startDate: new Date('2025-07-17'), endDate: new Date('2026-07-16'), isCurrent: true },
  });

  /* ---------- subjects: B.Ed. 1st year ---------- */
  const bed = programs.BED;
  if (!(await prisma.subject.count({ where: { programId: bed } }))) {
    await prisma.subject.createMany({
      data: [
        { programId: bed, term: 1, code: 'Eng. Ed. 411', title: 'Communicative English', order: 1 },
        { programId: bed, term: 1, code: 'Nep. Ed. 412', title: 'Nepali Language', order: 2 },
        { programId: bed, term: 1, code: 'Ed. 413', title: 'Philosophical and Sociological Foundations of Education', order: 3 },
        { programId: bed, term: 1, code: 'Ed. 414', title: 'Educational Psychology', order: 4 },
        { programId: bed, term: 1, code: 'Ed. 415', title: 'Computer Education', theoryFull: 75, theoryPass: 26, practicalFull: 25, practicalPass: 12.5, order: 5 },
      ],
    });
  }

  /* ---------- fee headings ---------- */
  if (!(await prisma.feeHead.count())) {
    await prisma.feeHead.createMany({
      data: [
        { title: 'Tuition fee', amount: 12000, departmentId: edu, order: 1 },
        { title: 'Examination fee', amount: 3500, departmentId: edu, order: 2 },
        { title: 'Library fee', amount: 1200, departmentId: edu, order: 3 },
        { title: 'Laboratory fee', amount: 1500, departmentId: edu, order: 4 },
        { title: 'Sports and extra-curricular fee', amount: 1000, departmentId: edu, order: 5 },
        { title: 'Admission fee', amount: 2500, order: 6 },
      ],
    });
  }

  /* ---------- staff (needed for the teacher account) ---------- */
  type StaffDef = {
    name: string; was?: string; post: string; departmentId: string; type: 'teaching' | 'non_teaching';
    qualificationLevel: string; qualification: string; specialization?: string; gender: 'male' | 'female';
    staffCode: string; ethnicity?: string; employment?: 'permanent' | 'contract' | 'part_time';
  };
  const staffDefs: StaffDef[] = [
    { name: 'Dr. Ram Prasad Yadav', was: 'Campus Chief name', post: 'Campus Chief', departmentId: depts['Administration Section'], type: 'teaching', qualificationLevel: 'PhD', qualification: 'PhD in Education, Tribhuvan University', specialization: 'Educational Leadership', gender: 'male', staffCode: 'T-001', ethnicity: 'Madhesi' },
    { name: 'Mr. Shiv Narayan Yadav', was: 'Assistant Campus Chief name', post: 'Assistant Campus Chief', departmentId: depts['Administration Section'], type: 'teaching', qualificationLevel: 'Master', qualification: 'M.Ed. in Mathematics Education', specialization: 'Mathematics', gender: 'male', staffCode: 'T-002', ethnicity: 'Madhesi' },
    { name: 'Sita Kumari Yadav', post: 'Lecturer — Educational Psychology', departmentId: edu, type: 'teaching', qualificationLevel: 'Master', qualification: 'M.Ed. in Educational Psychology', specialization: 'Educational Psychology', gender: 'female', staffCode: 'T-003', ethnicity: 'Madhesi' },
    { name: 'Ram Narayan Sah', post: 'Lecturer — English', departmentId: edu, type: 'teaching', qualificationLevel: 'Master', qualification: 'MA in English', specialization: 'English Language Teaching', gender: 'male', staffCode: 'T-004', ethnicity: 'Madhesi', employment: 'contract' },
    { name: 'Binod Kumar Jha', post: 'Lecturer — Physics', departmentId: sci, type: 'teaching', qualificationLevel: 'Master', qualification: 'M.Sc. in Physics', specialization: 'Physics', gender: 'male', staffCode: 'T-005', ethnicity: 'Madhesi' },
    { name: 'Anita Kumari Mandal', post: 'Lecturer — Chemistry', departmentId: sci, type: 'teaching', qualificationLevel: 'Master', qualification: 'M.Sc. in Chemistry', specialization: 'Chemistry', gender: 'female', staffCode: 'T-006', ethnicity: 'Madhesi' },
    { name: 'Kalpana Karki', post: 'Lecturer — Accountancy', departmentId: mgmt, type: 'teaching', qualificationLevel: 'Master', qualification: 'MBS, Tribhuvan University', specialization: 'Accounting and Finance', gender: 'female', staffCode: 'T-007', ethnicity: 'Brahmin/Chhetri' },
    { name: 'Manoj Kumar Chaudhary', post: 'Lecturer — Economics', departmentId: mgmt, type: 'teaching', qualificationLevel: 'Master', qualification: 'MA in Economics', specialization: 'Economics', gender: 'male', staffCode: 'T-008', ethnicity: 'Tharu', employment: 'part_time' },
    { name: 'Nisha Rai', post: 'Lecturer — Nepali', departmentId: hum, type: 'teaching', qualificationLevel: 'Master', qualification: 'MA in Nepali', specialization: 'Nepali Literature', gender: 'female', staffCode: 'T-009', ethnicity: 'Janajati' },
    { name: 'Dipak Ansari', post: 'Instructor — Computer Science', departmentId: sci, type: 'teaching', qualificationLevel: 'Bachelor', qualification: 'BIT', specialization: 'Computer Science', gender: 'male', staffCode: 'T-010', ethnicity: 'Muslim', employment: 'contract' },
    { name: 'Gita Chaudhary', post: 'Accountant', departmentId: depts['Accounts Section'], type: 'non_teaching', qualificationLevel: 'Bachelor', qualification: 'BBS', gender: 'female', staffCode: 'A-001', ethnicity: 'Tharu' },
    { name: 'Mohan Ram', post: 'Office Assistant', departmentId: depts['Administration Section'], type: 'non_teaching', qualificationLevel: '+2', qualification: '+2 Management', gender: 'male', staffCode: 'A-002', ethnicity: 'Dalit' },
    { name: 'Dinesh Mandal', post: 'Librarian', departmentId: depts.Library, type: 'non_teaching', qualificationLevel: 'Bachelor', qualification: 'BLISc', gender: 'male', staffCode: 'A-003', ethnicity: 'Madhesi' },
    { name: 'Sanjay Paswan', post: 'Examination Officer', departmentId: depts['Examination Section'], type: 'non_teaching', qualificationLevel: 'Bachelor', qualification: 'BA', gender: 'male', staffCode: 'A-004', ethnicity: 'Dalit' },
  ];
  const staff: Record<string, string> = {};
  for (const [i, { was, ...s }] of staffDefs.entries()) {
    const existing = await prisma.staff.findFirst({
      where: { OR: [{ name: s.name }, ...(was ? [{ name: was }] : []), { staffCode: s.staffCode }] },
    });
    const email = `${slug(s.name.replace(/^(Dr|Mr|Mrs|Ms)\.\s*/, '')).split('-')[0]}.${s.staffCode.toLowerCase()}@salheshcampus.edu.np`;
    const extra = {
      photo: person(s.gender, 10 + i * 7), email, phone: `98${String(42000000 + i * 1371137).slice(0, 8)}`,
      address: 'Lahan, Siraha', joinDate: new Date(Date.UTC(2010 + (i % 12), (i * 5) % 12, 1 + i)),
    };
    const row = existing ?? await prisma.staff.create({
      data: { ...s, ...extra, slug: `${slug(s.name)}-seed`, order: i + 1 },
    });
    // rename the placeholder chiefs from the first seed, then fill whatever is still empty
    const patch = { ...(was && row.name === was ? { name: s.name, post: s.post } : {}), ...fill(row, { ...extra, qualification: s.qualification, specialization: s.specialization, staffCode: s.staffCode }) };
    if (changed(patch)) await prisma.staff.update({ where: { id: row.id }, data: patch });
    staff[s.name] = row.id;
  }

  /* ---------- teaching assignments ---------- */
  const subjects = await prisma.subject.findMany({ where: { programId: bed, term: 1 } });
  const bySubjectCode = (c: string) => subjects.find((s) => s.code === c)!.id;
  const assign = [
    [staff['Sita Kumari Yadav'], bySubjectCode('Ed. 414')],
    [staff['Sita Kumari Yadav'], bySubjectCode('Ed. 413')],
    [staff['Ram Narayan Sah'], bySubjectCode('Eng. Ed. 411')],
  ];
  for (const [staffId, subjectId] of assign) {
    await prisma.teachingAssignment.upsert({
      where: { staffId_subjectId_section: { staffId, subjectId, section: '' } },
      update: {},
      create: { staffId, subjectId },
    });
  }

  /* ---------- leave types (yearly quotas — edit them in the admin under Staff leave) ---------- */
  const leaveTypes = [
    { name: 'Casual leave', daysPerYear: 6 }, { name: 'Festival leave', daysPerYear: 6 },
    { name: 'Sick leave', daysPerYear: 12 }, { name: 'Home leave', daysPerYear: 30 },
    { name: 'Maternity leave', daysPerYear: 98 }, { name: 'Paternity leave', daysPerYear: 15 },
    { name: 'Study leave', daysPerYear: 0 }, { name: 'Unpaid leave', daysPerYear: 0, paid: false },
  ];
  for (const [order, t] of leaveTypes.entries()) {
    await prisma.leaveType.upsert({ where: { name: t.name }, update: {}, create: { ...t, order } });
  }

  /* ---------- accounts ---------- */
  await account((process.env.ADMIN_EMAIL || 'admin@salheshcampus.edu.np').toLowerCase(), {
    name: process.env.ADMIN_NAME || 'Campus Admin', password: process.env.ADMIN_PASSWORD || 'Salhesh@2082', role: 'admin',
  });
  await account('emis@salheshcampus.edu.np', { name: 'EMIS Officer', password: 'Emis@2082', role: 'emis' });
  await account('education@salheshcampus.edu.np', { name: 'Education Department', password: 'Dept@2082', role: 'department', departmentId: edu });
  await account('sita@salheshcampus.edu.np', { name: 'Sita Kumari Yadav', password: 'Teacher@2082', role: 'teacher', staffId: staff['Sita Kumari Yadav'] });

  if (DEMO) await demo(bed, edu, year.id, subjects);

  console.log('Done. Log in to the admin app at http://localhost:3001');
}

/* =====================================================================
   Demo EMIS data — 30 B.Ed. first-year students, a week of attendance, one exam
   ===================================================================== */
async function demo(bed: string, edu: string, yearId: string, subjects: { id: string; theoryFull: number; practicalFull: number }[]) {
  const existing = await prisma.student.findMany({ where: { studentId: { startsWith: 'SCL-82-' } } });
  if (existing.length) {
    // earlier seeds created students without photos — add a portrait to each
    for (const [i, s] of existing.entries()) {
      if (!s.photo) await prisma.student.update({ where: { id: s.id }, data: { photo: person(s.gender, 3 + i * 3) } });
      if (s.dateOfBirth && !s.dobBs) await prisma.student.update({ where: { id: s.id }, data: { dobBs: bsString(s.dateOfBirth) } });
    }
    console.log('  demo students already exist — photos and BS birth dates filled, rest of demo data skipped');
    return;
  }
  const first = { male: ['Rajesh', 'Suresh', 'Anil', 'Bikash', 'Dipak', 'Manoj', 'Sanjay', 'Umesh', 'Ramesh', 'Arjun'], female: ['Sunita', 'Puja', 'Rina', 'Anita', 'Kalpana', 'Sarita', 'Nisha', 'Priya', 'Manisha', 'Rekha'] };
  const last: [string, string][] = [
    ['Yadav', 'Madhesi'], ['Sah', 'Madhesi'], ['Mandal', 'Madhesi'], ['Chaudhary', 'Tharu'], ['Ram', 'Dalit'],
    ['Paswan', 'Dalit'], ['Ansari', 'Muslim'], ['Rai', 'Janajati'], ['Karki', 'Brahmin/Chhetri'], ['Jha', 'Madhesi'],
  ];
  const districts: [string, string][] = [['Madhesh', 'Siraha'], ['Madhesh', 'Siraha'], ['Madhesh', 'Siraha'], ['Madhesh', 'Saptari'], ['Madhesh', 'Dhanusha'], ['Koshi', 'Udayapur']];

  const students = [];
  for (let i = 1; i <= 30; i += 1) {
    const gender = rand() < 0.55 ? 'female' as const : 'male' as const;
    const [surname, ethnicity] = pickOne(last);
    const [province, district] = pickOne(districts);
    const disability = rand() < 0.07;
    const dob = new Date(Date.UTC(2004 + Math.floor(rand() * 3), Math.floor(rand() * 12), 1 + Math.floor(rand() * 27)));
    const scholarship = rand() < 0.2 ? pickOne(['full', 'partial', 'dalit', 'merit'] as const) : 'none';
    students.push(await prisma.student.create({
      data: {
        studentId: `SCL-82-${String(i).padStart(3, '0')}`,
        name: `${pickOne(first[gender])} ${surname}`,
        gender, ethnicity, province, district,
        municipality: district === 'Siraha' ? 'Lahan' : '',
        dateOfBirth: dob,
        dobBs: bsString(dob),
        disability, disabilityType: disability ? pickOne(['Physical', 'Visual', 'Hearing']) : '',
        scholarship,
        programId: bed, departmentId: edu, term: 1, batch: '2082', rollNo: String(i),
        admissionDate: new Date('2025-08-01'), phone: `98${Math.floor(10000000 + rand() * 89999999)}`,
        guardianName: `${pickOne(first.male)} ${surname}`, guardianRelation: 'Father',
        photo: person(gender, 3 + i * 3),
      },
    }));
  }
  console.log('  30 demo students created');

  // a week of attendance for Educational Psychology
  const psych = (await prisma.subject.findFirst({ where: { programId: bed, code: 'Ed. 414' } }))!;
  for (let d = 7; d >= 1; d -= 1) {
    const date = new Date(); date.setUTCDate(date.getUTCDate() - d); date.setUTCHours(0, 0, 0, 0);
    if (date.getUTCDay() === 6) continue; // Saturday
    const day = date.toISOString().slice(0, 10);
    await prisma.attendanceSession.create({
      data: {
        key: [day, bed, 1, '', psych.id].join('|'), date, programId: bed, term: 1, subjectId: psych.id, takenBy: 'Sita Kumari Yadav',
        records: {
          create: students.map((s) => ({
            studentId: s.id,
            status: rand() < 0.82 ? 'present' as const : pickOne(['absent', 'late', 'leave'] as const),
          })),
        },
      },
    });
  }
  console.log('  a week of class attendance recorded');

  // first terminal exam with marks for every subject
  const exam = await prisma.exam.create({
    data: { title: 'First Terminal Examination 2082', type: 'terminal', programId: bed, term: 1, academicYearId: yearId, startDate: new Date('2025-12-01'), resultPublished: true },
  });
  for (const s of students) {
    for (const sub of subjects) {
      const ability = 0.35 + rand() * 0.6;
      await prisma.mark.create({
        data: {
          examId: exam.id, studentId: s.id, subjectId: sub.id,
          theory: Math.round(sub.theoryFull * ability),
          practical: sub.practicalFull ? Math.round(sub.practicalFull * Math.min(1, ability + 0.15)) : null,
          enteredBy: 'seed',
        },
      });
    }
  }
  console.log('  First Terminal Examination with marks created (result published)');
}

main()
  .catch((err) => { console.error(err); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
