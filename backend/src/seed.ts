import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import User from '../src/models/User';
import Department from '../src/models/Department';
import Semester from '../src/models/Semester';
import Section from '../src/models/Section';
import Subject from '../src/models/Subject';
import TeacherAssignment from '../src/models/TeacherAssignment';
import Student from '../src/models/Student';
import Feedback from '../src/models/Feedback';
import { hashPassword } from '../src/utils/hash';
import { generateRollNumber } from '../src/utils/rollNumber';

// Load environment variables
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const seedDatabase = async () => {
  const isMain = require.main === module;
  try {
    // Reuse an existing connection (e.g. in-memory DB started by the server)
    if (mongoose.connection.readyState !== 1) {
      const uri = process.env.MONGO_URI || '';
      if (!uri || uri === 'memory') {
        throw new Error('MONGO_URI not usable; run via the server or set a real MONGO_URI');
      }

      console.log('🔌 Connecting to MongoDB...');
      await mongoose.connect(uri);
    }

    console.log('🌱 Starting database seed...');

    // ---------- 1. Users ----------
    const defaultUsers = [
      { username: 'admin',     password: 'admin123',     role: 'admin'   as const, name: 'System Administrator',   email: 'admin@university.edu' },
      { username: 'teacher1',  password: 'teacher123',   role: 'teacher' as const, name: 'Dr. John Smith',          email: 'john.smith@university.edu' },
      { username: 'teacher2',  password: 'teacher123',   role: 'teacher' as const, name: 'Dr. Sarah Johnson',       email: 'sarah.johnson@university.edu' },
      { username: 'student1',  password: 'student123',   role: 'student' as const, name: 'Alice Williams',          email: 'alice.williams@student.university.edu' },
      { username: 'student2',  password: 'student123',   role: 'student' as const, name: 'Bob Brown',               email: 'bob.brown@student.university.edu' },
      { username: 'student3',  password: 'student123',   role: 'student' as const, name: 'Carol Davis',             email: 'carol.davis@student.university.edu' },
      { username: 'student4',  password: 'student123',   role: 'student' as const, name: 'David Miller',            email: 'david.miller@student.university.edu' },
      { username: 'student5',  password: 'student123',   role: 'student' as const, name: 'Emma Wilson',             email: 'emma.wilson@student.university.edu' },
    ];

    const users: Record<string, any> = {};
    let createdCount = 0;
    let skippedCount = 0;

    for (const u of defaultUsers) {
      let user = await User.findOne({ username: u.username });
      if (user) {
        skippedCount++;
      } else {
        const hashedPassword = await hashPassword(u.password);
        user = await User.create({ ...u, password: hashedPassword });
        createdCount++;
        console.log(`✅ Created ${u.role} '${u.username}'`);
      }
      users[u.username] = user;
    }
    console.log(`\n📊 Users: ${createdCount} created, ${skippedCount} skipped`);

    // ---------- 2. Academic structure ----------
    // Department → Semester → Section → Subjects → TeacherAssignments
    let department = await Department.findOne({ code: 'CS' });
    if (!department) {
      department = await Department.create({ name: 'Computer Science', code: 'CS' });
      console.log(`✅ Created department 'Computer Science' (CS)`);
    }

    let semester = await Semester.findOne({ departmentId: department._id, number: 1 });
    if (!semester) {
      semester = await Semester.create({ departmentId: department._id, number: 1, label: 'Fall 2026' });
      console.log(`✅ Created semester 1`);
    }

    let section = await Section.findOne({ semesterId: semester._id, name: 'A' });
    if (!section) {
      section = await Section.create({ semesterId: semester._id, name: 'A' });
      console.log(`✅ Created section A`);
    }

    const subjectDefs = [
      { name: 'Introduction to Programming', code: 'CS101' },
      { name: 'Data Structures',           code: 'CS201' },
    ];
    const subjects: any[] = [];
    for (const s of subjectDefs) {
      let subject = await Subject.findOne({ sectionId: section._id, code: s.code });
      if (!subject) {
        subject = await Subject.create({ sectionId: section._id, ...s });
        console.log(`✅ Created subject ${s.code} - ${s.name}`);
      }
      subjects.push(subject);
    }

    // Teacher → Subject assignments (unique per subject+section)
    const assignmentPairs: [string, any][] = [
      ['teacher1', subjects[0]],
      ['teacher2', subjects[1]],
    ];
    const assignments: any[] = [];
    for (const [teacherUsername, subject] of assignmentPairs) {
      const teacher = users[teacherUsername];
      let assignment = await TeacherAssignment.findOne({
        teacherId: teacher._id, subjectId: subject._id, sectionId: section._id, semesterId: semester._id,
      });
      if (!assignment) {
        assignment = await TeacherAssignment.create({
          teacherId: teacher._id, subjectId: subject._id, sectionId: section._id, semesterId: semester._id,
        });
        console.log(`✅ Assigned ${teacher.name} → ${subject.code}`);
      }
      assignments.push(assignment);
    }

    // ---------- 3. Student profiles (User + Student docs) ----------
    const studentUsernames = ['student1', 'student2', 'student3', 'student4', 'student5'];
    const students: any[] = [];
    for (const username of studentUsernames) {
      const user = users[username];
      let student = await Student.findOne({ userId: user._id });
      if (!student) {
        const rollNumber = await generateRollNumber(section._id.toString());
        student = await Student.create({
          userId: user._id,
          sectionId: section._id,
          semesterId: semester._id,
          rollNumber,
          cnic: `${user.username}-cnic`,
          phone: '0300-0000000',
        });
        console.log(`✅ Created student profile for '${username}' (roll ${rollNumber})`);
      }
      students.push(student);
    }

    // ---------- 4. Sample feedback so dashboards show data ----------
    const sampleFeedback = [
      { rating: 9,  comment: 'Excellent teacher, very clear explanations.' },
      { rating: 8,  comment: 'Good course material and helpful feedback.' },
      { rating: 7,  comment: 'Decent lectures, could use more examples.' },
      { rating: 9,  comment: 'One of the best teachers this semester.' },
      { rating: 6,  comment: 'Pace was a bit fast for some topics.' },
    ];
    let feedbackCount = 0;
    for (const student of students) {
      for (let i = 0; i < assignments.length; i++) {
        const existing = await Feedback.findOne({ studentId: student._id, assignmentId: assignments[i]._id });
        if (!existing) {
          const f = sampleFeedback[(students.indexOf(student) + i) % sampleFeedback.length];
          await Feedback.create({ studentId: student._id, assignmentId: assignments[i]._id, ...f });
          feedbackCount++;
        }
      }
    }
    if (feedbackCount > 0) console.log(`✅ Created ${feedbackCount} feedback entries`);

    console.log('\n🔑 Login credentials:');
    console.log('  Admin:    admin     / admin123');
    console.log('  Teacher:  teacher1  / teacher123');
    console.log('  Teacher:  teacher2  / teacher123');
    for (const s of studentUsernames) console.log(`  Student:  ${s.padEnd(9)} / student123`);

    if (isMain) process.exit(0);
  } catch (err) {
    console.error('❌ Failed to seed database:', err);
    if (isMain) process.exit(1);
    throw err;
  }
};

// Run seed if called directly, export function if imported
if (require.main === module) {
  seedDatabase();
}

export { seedDatabase };
