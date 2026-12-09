// ============================================================================
// TEMPORARY DEMO BANK — Current Affairs without AI tokens (one week, Dec 2026)
// ----------------------------------------------------------------------------
// 25 ready-made Current Affairs lessons, 5 for each of Classes 6–10, written
// from real Press Information Bureau releases (links below). Used only when
// CA_DEMO_BANK=on. Each pick is checked with the same rules as AI lessons
// (question rules + class reading level) before it is published.
//
// TO REMOVE LATER: delete this file and the small block marked
// "TEMPORARY DEMO BANK" in src/server/daily.ts, then remove CA_DEMO_BANK
// from .env.local and Vercel. Nothing else depends on it.
// ============================================================================

import type { CurrentAffairsIntro, Option, OptionId, Question, QuizSet } from "./types";
import { validateQuestions } from "@/lib/validation";
import { gradeLevelProblems, isPibUrl } from "@/lib/grade-level";

type Q = [prompt: string, options: [string, string, string, string], correct: 0 | 1 | 2 | 3, explanation: string, tags: string[]];

export interface DemoLesson {
  key: string;
  grade: number;
  headline: string;
  eventDate: string; // the date of the event / release
  publisher: string; // "Press Information Bureau (…)"
  url: string; // the PIB release
  passage: string[];
  questions: Q[];
}

const PIB = (prid: number) => `https://www.pib.gov.in/PressReleasePage.aspx?PRID=${prid}`;

export const DEMO_LESSONS: DemoLesson[] = [
  // ------------------------------------------------------------------ Class 6
  {
    key: "hornbill-2026", grade: 6,
    headline: "The Hornbill Festival begins in Nagaland",
    eventDate: "2026-12-01", publisher: "Press Information Bureau (President's Secretariat)", url: PIB(2344557),
    passage: [
      "The 27th Hornbill Festival began on 1 December 2026. It opened at Kisama in Nagaland. President Droupadi Murmu came to the opening day.",
      "The festival is called the Festival of Festivals. All the tribes of Nagaland come together for it. The President said this shows the unity of the people. She also liked the beauty of the Heritage Village at Kisama.",
      "The President said the festival has put Nagaland on India's tourism map. She asked the people of the state to welcome visitors in a careful way. Tourism should help people today and also protect nature for the future.",
    ],
    questions: [
      ["Where did the 27th Hornbill Festival open?", ["Kisama in Nagaland", "Shillong in Meghalaya", "Gangtok in Sikkim", "Imphal in Manipur"], 0, "The passage says the festival opened at Kisama in Nagaland.", ["detail", "culture"]],
      ["What is the Hornbill Festival called?", ["The Festival of Lights", "The Festival of Festivals", "The Harvest Festival", "The Festival of Colours"], 1, "It is called the Festival of Festivals.", ["detail", "culture"]],
      ["Who came to the opening day?", ["The Prime Minister", "A cricket captain", "President Droupadi Murmu", "A film star"], 2, "President Droupadi Murmu came to the opening day.", ["detail", "people"]],
      ["Why did the President say the festival shows unity?", ["It is held in many countries", "Only one tribe takes part", "It has no visitors", "All the tribes of Nagaland come together"], 3, "All the tribes of Nagaland come together, which shows unity.", ["inference", "culture"]],
      ["What did the President ask people to do?", ["Welcome visitors in a careful way that protects nature", "Stop all tourism", "Close the Heritage Village", "Hold the festival only once in ten years"], 0, "She asked them to welcome visitors carefully so tourism also protects nature.", ["detail", "environment"]],
    ],
  },
  {
    key: "soil-day-sikkim-2026", grade: 6,
    headline: "School children in Sikkim learn about soil",
    eventDate: "2026-12-04", publisher: "Press Information Bureau (Ministry of Agriculture & Farmers Welfare)", url: PIB(2345727),
    passage: [
      "A college in Ranipool, Sikkim, held a special programme for World Soil Day 2026. The college is called CAEPHT. It is part of the Central Agricultural University, Imphal.",
      "Eighteen students and three teachers came from two nearby schools. This year's theme was \"Tackle Soil Compaction, Boost Food Production\". Soil compaction happens when soil gets pressed down too hard. Then water and roots cannot move through it easily.",
      "The students did many things with their own hands. They checked how fine or rough soil is. They tested the food that plants get from soil. They also measured the flow of a river. They saw how rain water can wash soil away.",
    ],
    questions: [
      ["Which day was this programme held for?", ["World Water Day", "World Soil Day", "Earth Hour", "World Book Day"], 1, "The programme was held for World Soil Day 2026.", ["detail", "environment"]],
      ["How many students took part?", ["Eight", "Ten", "Eighteen", "Eighty"], 2, "Eighteen students came from two nearby schools.", ["detail", "numbers"]],
      ["What happens when soil is pressed down too hard?", ["Water and roots cannot move through it easily", "It turns into sand", "It becomes a river", "Plants grow faster"], 0, "The passage says water and roots cannot move through compacted soil easily.", ["inference", "science"]],
      ["In which state is Ranipool?", ["Assam", "Kerala", "Punjab", "Sikkim"], 3, "The passage says Ranipool is in Sikkim.", ["detail", "places"]],
      ["What did the students see about rain water?", ["It makes soil harder", "It can wash soil away", "It turns soil red", "It never touches soil"], 1, "They saw how rain water can wash soil away.", ["detail", "science"]],
    ],
  },
  {
    key: "kiyg-2026-opening", grade: 6,
    headline: "Khelo India Youth Games begin in Hyderabad",
    eventDate: "2026-12-09", publisher: "Press Information Bureau (Ministry of Youth Affairs and Sports)", url: PIB(2347414),
    passage: [
      "The eighth Khelo India Youth Games will open on 11 December 2026. The opening will be at Lal Bahadur Shastri Stadium in Hyderabad. The Games will go on until 22 December.",
      "Matches will be held in six cities of Telangana. About 5,914 young athletes are expected to take part. There will be 29 sports in all. Softball will be a full sport at these Games for the first time.",
      "Two sports will be shown as special displays. One is sailing. The other is Kyarra Samu, an old martial art from Telangana. The Games want to show values like friendship and respect.",
    ],
    questions: [
      ["In which city will the Games open?", ["Chennai", "Hyderabad", "Pune", "Lucknow"], 1, "The opening will be at Lal Bahadur Shastri Stadium in Hyderabad.", ["detail", "sports"]],
      ["How many sports will there be in all?", ["29", "11", "6", "22"], 0, "The passage says there will be 29 sports in all.", ["detail", "numbers"]],
      ["Which sport is a full sport at these Games for the first time?", ["Hockey", "Football", "Softball", "Swimming"], 2, "Softball will be a full sport for the first time.", ["detail", "sports"]],
      ["What is Kyarra Samu?", ["A kind of boat", "A dance from Kerala", "A new stadium", "An old martial art from Telangana"], 3, "Kyarra Samu is an old martial art from Telangana.", ["detail", "culture"]],
      ["Until which date will the Games go on?", ["11 December", "1 January", "22 December", "6 December"], 2, "The Games will go on until 22 December.", ["detail", "dates"]],
    ],
  },
  {
    key: "kts5-namo-ghat-yoga", grade: 6,
    headline: "Students enjoy yoga and books at Namo Ghat",
    eventDate: "2026-12-04", publisher: "Press Information Bureau (Ministry of Education)", url: PIB(2345797),
    passage: [
      "About 100 students from schools in Varanasi spent a fun day at Namo Ghat. The day was part of the Kashi Tamil Sangamam. The National Book Trust planned the activities for them.",
      "The day began with yoga for children. Teachers showed poses like Vrikshasana, the tree pose. They told the students how yoga helps both the body and the mind. Then the children learned simple ways to breathe slowly and stay calm.",
      "There was also a quiz, and the winners got certificates and gifts. The students learned about a free online library. It has more than 7,000 books in over 25 Indian languages.",
    ],
    questions: [
      ["How many students took part?", ["About 100", "About 10", "About 1,000", "About 25"], 0, "About 100 students from schools in Varanasi took part.", ["detail", "numbers"]],
      ["Where were the activities held?", ["India Gate", "Namo Ghat", "Marine Drive", "Lal Bagh"], 1, "The activities were held at Namo Ghat.", ["detail", "places"]],
      ["What is Vrikshasana?", ["A breathing game", "A type of book", "A river", "The tree pose in yoga"], 3, "The passage says Vrikshasana is the tree pose.", ["detail", "health"]],
      ["What did the quiz winners get?", ["Money", "A trip", "Certificates and gifts", "New phones"], 2, "The winners got certificates and gifts.", ["detail"]],
      ["How many books does the free online library have?", ["About 700", "More than 7,000", "Exactly 25", "One million"], 1, "It has more than 7,000 books in over 25 Indian languages.", ["detail", "numbers"]],
    ],
  },
  {
    key: "unesco-henna-2026", grade: 6,
    headline: "Henna joins UNESCO's list of living heritage",
    eventDate: "2026-12-03", publisher: "Press Information Bureau (Ministry of Culture)", url: PIB(2345493),
    passage: [
      "Henna is now on a special UNESCO list. The list is for living culture, like customs, art and festivals that people still follow. The decision was made on 3 December 2026 at a meeting in Xiamen, China.",
      "India shared this listing with many other countries. The United Arab Emirates led the group. With India, 17 countries are now part of it.",
      "Henna is used in many happy moments in people's lives. With this listing, India now has 17 items on UNESCO's lists of living heritage. Dr. Sandhya Purecha led India's team at the meeting.",
    ],
    questions: [
      ["What has been added to the UNESCO list?", ["Henna", "Yoga", "Kathak dance", "Basmati rice"], 0, "Henna has been added to UNESCO's list of living heritage.", ["detail", "culture"]],
      ["Where was the meeting held?", ["New Delhi, India", "Paris, France", "Xiamen, China", "Dubai, UAE"], 2, "The decision was made at a meeting in Xiamen, China.", ["detail", "places"]],
      ["Which country led the group?", ["India", "China", "Egypt", "The United Arab Emirates"], 3, "The United Arab Emirates led the group.", ["detail", "world"]],
      ["How many items does India now have on these UNESCO lists?", ["7", "17", "70", "3"], 1, "India now has 17 items on UNESCO's lists of living heritage.", ["detail", "numbers"]],
      ["What kind of things are on this UNESCO list?", ["Old buildings only", "Living culture that people still follow", "Wild animals", "New inventions"], 1, "The list is for living culture, like customs, art and festivals.", ["inference", "culture"]],
    ],
  },

  // ------------------------------------------------------------------ Class 7
  {
    key: "constitution-day-2026", grade: 7,
    headline: "India celebrates Constitution Day",
    eventDate: "2026-11-26", publisher: "Press Information Bureau (Ministry of Parliamentary Affairs)", url: PIB(2342098),
    passage: [
      "India celebrated Constitution Day, or Samvidhan Diwas, on 26 November 2026. On this day in 1949, the Constituent Assembly adopted the Constitution of India.",
      "People across the country read the Preamble together online. The reading was available in 23 languages on the MyGov portal. Those who took part could download a certificate. Officers at Parliament House read the Preamble together at 11 in the morning.",
      "Young people joined in too. A Constitution Quiz ran online from 18 to 26 November. Youth meetings were held in 786 districts across all 36 States and Union Territories. Schools and other groups held essay writing, debates and quizzes. The day also remembers Dr. B.R. Ambedkar, who led the committee that drafted the Constitution.",
    ],
    questions: [
      ["On which date is Constitution Day celebrated?", ["26 January", "15 August", "26 November", "2 October"], 2, "Constitution Day was celebrated on 26 November 2026.", ["detail", "dates"]],
      ["In which year was the Constitution adopted?", ["1949", "1947", "1950", "1952"], 0, "The Constituent Assembly adopted the Constitution in 1949.", ["detail", "history"]],
      ["In how many languages could people read the Preamble online?", ["10", "23", "36", "786"], 1, "The reading was available in 23 languages on MyGov.", ["detail", "numbers"]],
      ["In how many districts were youth meetings held?", ["26", "36", "1949", "786"], 3, "Youth meetings were held in 786 districts.", ["detail", "numbers"]],
      ["Who led the committee that drafted the Constitution?", ["Mahatma Gandhi", "Dr. B.R. Ambedkar", "Sardar Patel", "Rabindranath Tagore"], 1, "The passage says Dr. B.R. Ambedkar led the drafting committee.", ["detail", "history"]],
    ],
  },
  {
    key: "disability-awards-2026", grade: 7,
    headline: "President gives national awards on Disability Day",
    eventDate: "2026-12-03", publisher: "Press Information Bureau (President's Secretariat)", url: PIB(2345103),
    passage: [
      "On 3 December 2026, President Droupadi Murmu gave out national awards in New Delhi. The awards honour people and groups who help persons with disabilities. The day was the International Day of Persons with Disabilities.",
      "The President congratulated all the winners. She said their stories can give hope and self-confidence to many families. She also spoke about a law from 2016 that protects the rights of persons with disabilities.",
      "The President said that making places easy for everyone to use is not a favour. It is a need for a fair society. She said a developed India must also be an India where everyone can take part. She hopes new helpful technology made in India will help people around the world.",
    ],
    questions: [
      ["On which date were the awards given?", ["3 December", "26 November", "15 August", "10 December"], 0, "The awards were given on 3 December 2026.", ["detail", "dates"]],
      ["Who gave out the awards?", ["The Prime Minister", "A sports minister", "President Droupadi Murmu", "A state governor"], 2, "President Droupadi Murmu gave out the awards.", ["detail", "people"]],
      ["Which day was being marked?", ["Children's Day", "Teachers' Day", "World Health Day", "International Day of Persons with Disabilities"], 3, "The day was the International Day of Persons with Disabilities.", ["detail"]],
      ["What did the President say about making places easy for everyone to use?", ["It is a favour", "It is a need for a fair society", "It costs too much", "It is only for big cities"], 1, "She said it is not a favour but a need for a fair society.", ["inference", "society"]],
      ["In which year was the law she spoke about made?", ["2016", "2006", "2026", "1996"], 0, "She spoke about a law from 2016.", ["detail", "numbers"]],
    ],
  },
  {
    key: "purple-fair-kolkata-2026", grade: 7,
    headline: "The Purple Fair celebrates many talents in Kolkata",
    eventDate: "2026-12-03", publisher: "Press Information Bureau (Ministry of Finance)", url: PIB(2345273),
    passage: [
      "A special fair called The Purple Fair 2026 was held near Kolkata. It ran from 30 November to 5 December 2026. It marked the International Day of Persons with Disabilities.",
      "The fair took place at the Ramakrishna Mission Blind Boys' Academy in Narendrapur. The Academy and the Kolkata campus of the National Academy of Direct Taxes planned it together.",
      "The main aim was to show the talents and skills of people who cannot see. The fair also asked everyone to treat persons with disabilities with respect and as equals. Its message was simple. A disability cannot stop a person's talent or success.",
    ],
    questions: [
      ["What was the name of the fair?", ["The Blue Fair", "The Purple Fair", "The Book Fair", "The Science Fair"], 1, "The fair was called The Purple Fair 2026.", ["detail"]],
      ["Where was the fair held?", ["Ramakrishna Mission Blind Boys' Academy, Narendrapur", "A stadium in Delhi", "A school in Mumbai", "A park in Chennai"], 0, "It was held at the Ramakrishna Mission Blind Boys' Academy in Narendrapur.", ["detail", "places"]],
      ["When did the fair end?", ["30 November", "1 January", "3 December", "5 December"], 3, "The fair ran from 30 November to 5 December 2026.", ["detail", "dates"]],
      ["Whose talents did the fair mainly show?", ["Famous singers", "Football players", "People who cannot see", "Farmers"], 2, "The main aim was to show the talents of people who cannot see.", ["detail", "society"]],
      ["What was the fair's message?", ["Talent depends on money", "A disability cannot stop a person's talent or success", "Only adults can be talented", "Fairs are only for children"], 1, "Its message was that a disability cannot stop talent or success.", ["inference", "society"]],
    ],
  },
  {
    key: "tribal-talent-samagam-iitd", grade: 7,
    headline: "Tribal students meet at IIT Delhi",
    eventDate: "2026-12-08", publisher: "Press Information Bureau (Ministry of Tribal Affairs)", url: PIB(2347351),
    passage: [
      "A two-day meeting called the Tribal Talent Samagam 2026 began on 8 December at IIT Delhi. About 200 tribal students who get scholarships and fellowships from the government are taking part.",
      "Minister Durgadas Uikey opened the event. He shared his own story. He said he got a scholarship of just 30 rupees, from Class 6 until his college studies. Today, students can get help from five scholarship schemes.",
      "The Ministry of Tribal Affairs is asking the students for ideas to improve the scholarship rules. An IIT Delhi professor talked about the Adi Vaani project. It works with nine tribal languages.",
    ],
    questions: [
      ["Where is the Tribal Talent Samagam being held?", ["IIT Bombay", "IIT Delhi", "IIT Madras", "IIT Kanpur"], 1, "The meeting began at IIT Delhi.", ["detail", "places"]],
      ["About how many students are taking part?", ["About 20", "About 200", "About 2,000", "About 30"], 1, "About 200 tribal students are taking part.", ["detail", "numbers"]],
      ["How much was the minister's scholarship when he was a student?", ["30 rupees", "300 rupees", "3,000 rupees", "5 rupees"], 0, "He said he got a scholarship of just 30 rupees.", ["detail", "numbers"]],
      ["What is the ministry asking students for?", ["Money", "Sports medals", "Ideas to improve the scholarship rules", "New school buildings"], 2, "The ministry is asking for ideas to improve the scholarship rules.", ["detail"]],
      ["How many tribal languages does the Adi Vaani project work with?", ["Two", "Five", "Thirty", "Nine"], 3, "The Adi Vaani project works with nine tribal languages.", ["detail", "language"]],
    ],
  },
  {
    key: "kts5-inauguration", grade: 7,
    headline: "Kashi Tamil Sangamam celebrates the Thirukkural",
    eventDate: "2026-11-28", publisher: "Press Information Bureau (Vice President's Secretariat)", url: PIB(2343027),
    passage: [
      "The fifth Kashi Tamil Sangamam began in Varanasi on 28 November 2026. Vice-President C. P. Radhakrishnan opened it. The Sangamam celebrates the old bond between Tamil Nadu and Kashi.",
      "This year's theme is \"Let Us Learn the Thirukkural\". The Thirukkural is a famous old book of Tamil wisdom. At the opening, the Vice-President released the Thirukkural in 50 languages. Ten of these are foreign languages.",
      "About 1,400 people from Tamil Nadu are taking part this year. The event is run by the Ministry of Education with IIT Madras, Banaras Hindu University and others.",
    ],
    questions: [
      ["In which city did the fifth Kashi Tamil Sangamam begin?", ["Chennai", "Madurai", "Varanasi", "Delhi"], 2, "It began in Varanasi on 28 November 2026.", ["detail", "places"]],
      ["What is the Thirukkural?", ["A famous old book of Tamil wisdom", "A new train", "A temple", "A Tamil film"], 0, "The Thirukkural is a famous old book of Tamil wisdom.", ["detail", "culture"]],
      ["In how many languages was the Thirukkural released?", ["13", "16", "1,400", "50"], 3, "The Vice-President released it in 50 languages.", ["detail", "numbers"]],
      ["About how many people from Tamil Nadu are taking part?", ["About 140", "About 1,400", "About 14,000", "About 50"], 1, "About 1,400 people from Tamil Nadu are taking part.", ["detail", "numbers"]],
      ["What does the Sangamam celebrate?", ["The bond between Tamil Nadu and Kashi", "A cricket match", "A new airport", "The start of winter"], 0, "It celebrates the old bond between Tamil Nadu and Kashi.", ["inference", "culture"]],
    ],
  },

  // ------------------------------------------------------------------ Class 8
  {
    key: "soil-health-entrepreneurs", grade: 8,
    headline: "A plan to train one lakh Soil Health Entrepreneurs",
    eventDate: "2026-12-05", publisher: "Press Information Bureau (Ministry of Agriculture & Farmers Welfare)", url: PIB(2346017),
    passage: [
      "On World Soil Day 2026, Agriculture Minister Shivraj Singh Chouhan started a new plan in Vidisha, Madhya Pradesh. It aims to train one lakh Soil Health Entrepreneurs across India.",
      "These young people will get soil-testing kits and machines. They will test soil, make soil health cards and advise farmers on what their fields need. There will be about one entrepreneur for every 100 to 150 farmers. The first group of 1,000 will start in four districts of Madhya Pradesh.",
      "Tests of 2.43 lakh soil samples from 615 districts showed a problem. Many soils lack sulphur, zinc and boron. About half the samples had low organic carbon, which is important for healthy soil.",
    ],
    questions: [
      ["Where was the plan launched?", ["Vidisha, Madhya Pradesh", "Pune, Maharashtra", "Patna, Bihar", "Kochi, Kerala"], 0, "It was launched in Vidisha, Madhya Pradesh, on World Soil Day.", ["detail", "places"]],
      ["How many Soil Health Entrepreneurs does the plan aim to train?", ["One thousand", "Ten thousand", "One lakh", "One crore"], 2, "The plan aims to train one lakh Soil Health Entrepreneurs.", ["detail", "numbers"]],
      ["About how many farmers will each entrepreneur serve?", ["5 to 10", "100 to 150", "1,000 to 1,500", "Only one"], 1, "There will be about one entrepreneur for every 100 to 150 farmers.", ["detail", "numbers"]],
      ["Which nutrients do many soils lack?", ["Iron, gold and silver", "Salt and sugar", "Oxygen and nitrogen", "Sulphur, zinc and boron"], 3, "Many soils lack sulphur, zinc and boron.", ["detail", "science"]],
      ["What will the entrepreneurs make for farmers?", ["Soil health cards", "New tractors", "Weather reports", "Seed shops"], 0, "They will test soil and make soil health cards.", ["detail", "agriculture"]],
    ],
  },
  {
    key: "iisf-2026-pune", grade: 8,
    headline: "Pune to host the India International Science Festival",
    eventDate: "2026-11-18", publisher: "Press Information Bureau (Ministry of Science & Technology)", url: PIB(2338038),
    passage: [
      "The 12th India International Science Festival, or IISF 2026, will be held in Pune in December 2026. Its theme is \"India's Science, World's Future\". Minister Dr. Jitendra Singh opened the curtain raiser in New Delhi and launched the festival website.",
      "The festival will spread across five research and study campuses in Pune. There will be 26 programmes held at 17 working laboratories. Seven Union Ministries and Departments and 16 national institutions are taking part.",
      "A Nobel Prize winner, Sir Tim Hunt, will give a special lecture. Before the festival, curtain raiser events are being held in 13 cities. Pune is hosting IISF for the first time. Earlier editions were held in cities like Chandigarh, Hyderabad, Goa and Delhi.",
    ],
    questions: [
      ["Which city will host IISF 2026?", ["Chandigarh", "Goa", "Pune", "Hyderabad"], 2, "IISF 2026 will be held in Pune.", ["detail", "places"]],
      ["What is the theme of IISF 2026?", ["India's Science, World's Future", "Science for Villages", "Labs to Land", "Space for All"], 0, "The theme is \"India's Science, World's Future\".", ["detail", "science"]],
      ["How many campuses in Pune will the festival use?", ["Two", "Five", "Thirteen", "Seventeen"], 1, "The festival will spread across five campuses in Pune.", ["detail", "numbers"]],
      ["Who will give a special lecture?", ["An astronaut", "A cricket player", "A film director", "Nobel Prize winner Sir Tim Hunt"], 3, "Sir Tim Hunt, a Nobel Prize winner, will give a special lecture.", ["detail", "people"]],
      ["In how many cities are curtain raiser events being held?", ["5", "7", "13", "26"], 2, "Curtain raiser events are being held in 13 cities.", ["detail", "numbers"]],
    ],
  },
  {
    key: "navy-day-2026", grade: 8,
    headline: "Navy Day honours held at the new Nausena Bhawan",
    eventDate: "2026-12-04", publisher: "Press Information Bureau (Ministry of Defence)", url: PIB(2345844),
    passage: [
      "The Indian Navy marked Navy Day on 4 December 2026 with a ceremony at Nausena Bhawan in New Delhi. It was the first time this ceremony was held at the newly built headquarters.",
      "Admiral Krishna Swaminathan, the Chief of the Naval Staff, reviewed the ceremony. A 50-member guard and the Naval Band took part. The Admiral gave 10 Unit Citations, which are awards for whole teams. Four went to units on land and six went to units that work at sea. Three sailors also received the Nao Sena Medal for bravery.",
      "Navy Day is celebrated every year on 4 December. It remembers the Indian Navy's victory at sea in 1971.",
    ],
    questions: [
      ["On which date is Navy Day celebrated?", ["7 December", "4 December", "26 January", "15 January"], 1, "Navy Day is celebrated every year on 4 December.", ["detail", "dates"]],
      ["Where was this year's ceremony held?", ["Nausena Bhawan, New Delhi", "Gateway of India, Mumbai", "Kochi harbour", "Port Blair"], 0, "The ceremony was held at Nausena Bhawan in New Delhi.", ["detail", "places"]],
      ["How many Unit Citations were given?", ["3", "4", "6", "10"], 3, "The Admiral gave 10 Unit Citations.", ["detail", "numbers"]],
      ["What is a Unit Citation?", ["A medal for one sailor", "A new ship", "An award for a whole team", "A navy song"], 2, "The passage explains that Unit Citations are awards for whole teams.", ["vocabulary"]],
      ["What does Navy Day remember?", ["The Navy's victory at sea in 1971", "The first Indian ship", "The opening of a port", "A sports event"], 0, "It remembers the Indian Navy's victory at sea in 1971.", ["detail", "history"]],
    ],
  },
  {
    key: "heritage-ppp-policy", grade: 8,
    headline: "New policy to improve visitor services at monuments",
    eventDate: "2026-12-09", publisher: "Press Information Bureau (Union Cabinet)", url: PIB(2347469),
    passage: [
      "The Union Cabinet has approved a new National Heritage Public-Private Partnership policy. Under it, private companies can help build better visitor facilities at monuments protected by the central government. The government will still take care of looking after and protecting the monuments.",
      "India has more than 3,600 monuments and sites protected by the central government. It also has 45 UNESCO World Heritage Sites. Right now, only 144 protected monuments have entry tickets. The plan is to raise this to 500, step by step.",
      "New facilities may include museums, guided tours, cultural shows and digital experiences. There will also be better access for everyone. The policy is expected to create about 80,000 jobs in heritage and tourism.",
    ],
    questions: [
      ["Who approved the new heritage policy?", ["The Supreme Court", "UNESCO", "The Union Cabinet", "A state government"], 2, "The Union Cabinet approved the policy.", ["detail", "government"]],
      ["How many protected monuments have entry tickets right now?", ["144", "500", "3,600", "45"], 0, "Only 144 protected monuments have entry tickets right now.", ["detail", "numbers"]],
      ["How many UNESCO World Heritage Sites does India have?", ["144", "45", "17", "80"], 1, "India has 45 UNESCO World Heritage Sites.", ["detail", "numbers"]],
      ["Who will still look after and protect the monuments?", ["Private companies", "Tourists", "Schools", "The government"], 3, "The government will still take care of protecting the monuments.", ["inference", "government"]],
      ["About how many jobs is the policy expected to create?", ["8,000", "80,000", "8 lakh", "800"], 1, "It is expected to create about 80,000 jobs.", ["detail", "numbers"]],
    ],
  },
  {
    key: "meghalaya-accessibility-award", grade: 8,
    headline: "Meghalaya wins a national award for accessibility",
    eventDate: "2026-12-03", publisher: "Press Information Bureau (Ministry of Social Justice & Empowerment)", url: PIB(2345442),
    passage: [
      "The state of Meghalaya has won a national award for its work for persons with disabilities. The President gave the award at Vigyan Bhawan in New Delhi on 3 December 2026. Bridget Warshong, the state's Commissioner for this work, received it.",
      "The state checked 41 government buildings. The aim was to see if people who use wheelchairs or have other needs could enter and move around them easily. This was done under the Accessible India Campaign.",
      "The state also made the Meghalaya SignBank App. Experts and deaf people helped to build it. The app helps people who use sign language find what they need to know. It won an eNorth East Award in 2023.",
    ],
    questions: [
      ["Which state won the national award?", ["Assam", "Meghalaya", "Mizoram", "Tripura"], 1, "The state of Meghalaya won the award.", ["detail", "places"]],
      ["How many government buildings did the state check?", ["14", "41", "84", "2026"], 1, "Meghalaya checked 41 government buildings.", ["detail", "numbers"]],
      ["What is the Meghalaya SignBank App for?", ["Paying bills", "Booking trains", "Helping sign language users find what they need to know", "Playing games"], 2, "The app helps people who use sign language find what they need to know.", ["detail", "technology"]],
      ["Where was the award given?", ["Vigyan Bhawan, New Delhi", "Shillong", "Guwahati", "Mumbai"], 0, "The President gave the award at Vigyan Bhawan in New Delhi.", ["detail", "places"]],
      ["Under which campaign were the buildings checked?", ["Swachh Bharat", "Digital India", "Make in India", "Accessible India Campaign"], 3, "The buildings were checked under the Accessible India Campaign.", ["detail", "government"]],
    ],
  },

  // ------------------------------------------------------------------ Class 9
  {
    key: "sagarmala-2", grade: 9,
    headline: "Cabinet approves Sagarmala 2.0 for ports and islands",
    eventDate: "2026-12-09", publisher: "Press Information Bureau (Union Cabinet)", url: PIB(2347515),
    passage: [
      "The Union Cabinet has approved Sagarmala 2.0, a scheme for port-led development. It has a budget of about ₹8,872.85 crore and will run for ten years, from 2026-27 to 2035-36.",
      "The scheme will give money to states, Union Territories, major ports and other government agencies. It has five parts: port-led development, island development, coastal communities and coastal shipping, port modernisation, and better port connections. Projects will be chosen through a challenge, and states must agree to make certain reforms to get funds.",
      "The government will pay up to half the cost of most projects. Island projects can be fully funded. The scheme expects 18 island projects in Andaman & Nicobar and Lakshadweep. It also aims to help 35,000 to 50,000 fishermen.",
    ],
    questions: [
      ["For how many years will Sagarmala 2.0 run?", ["Five", "Ten", "Fifteen", "Twenty"], 1, "It will run for ten years, from 2026-27 to 2035-36.", ["detail", "numbers"]],
      ["What is the approximate budget of the scheme?", ["₹8,872.85 crore", "₹888 crore", "₹88,728 crore", "₹8.87 crore"], 0, "The budget is about ₹8,872.85 crore.", ["detail", "economy"]],
      ["How much of the cost of island projects can be funded?", ["None", "A quarter", "Half", "All of it"], 3, "Island projects can be fully funded.", ["detail", "economy"]],
      ["How will projects be chosen?", ["By lottery", "Through a challenge, linked to reforms", "Only by ports", "By the fishermen"], 1, "Projects will be chosen through a challenge, and states must agree to reforms.", ["inference", "government"]],
      ["How many island projects are expected?", ["5", "10", "18", "50"], 2, "The scheme expects 18 island projects.", ["detail", "numbers"]],
    ],
  },
  {
    key: "gumani-malda-rail", grade: 9,
    headline: "New rail lines and a Ganga bridge for Gumani–Malda Town",
    eventDate: "2026-12-09", publisher: "Press Information Bureau (Ministry of Railways)", url: PIB(2347517),
    passage: [
      "The Cabinet Committee on Economic Affairs has approved new third and fourth rail lines between Gumani and Malda Town. The project includes a new rail bridge over the Ganga. It covers three districts in West Bengal and Jharkhand.",
      "The project will add about 59 km to the rail network and cost about ₹5,451 crore. It should be finished by 2029-30. Building it will create about 40 lakh days of work. About 940 villages, home to nearly 19 lakh people, will get better rail links.",
      "The new lines will let trains carry about 40 million more tonnes of goods each year. Moving goods by rail instead of road saves fuel. The railways expect to save about 4 crore litres of imported oil and cut carbon dioxide by about 21 crore kg. That is like planting about 84 lakh trees.",
    ],
    questions: [
      ["Between which places will the new rail lines run?", ["Gumani and Malda Town", "Patna and Gaya", "Howrah and Puri", "Ranchi and Dhanbad"], 0, "The lines will run between Gumani and Malda Town.", ["detail", "places"]],
      ["Over which river will a new rail bridge be built?", ["Yamuna", "Brahmaputra", "Ganga", "Godavari"], 2, "The project includes a new rail bridge over the Ganga.", ["detail", "geography"]],
      ["About how many villages will get better rail links?", ["59", "940", "19 lakh", "40 lakh"], 1, "About 940 villages will get better rail links.", ["detail", "numbers"]],
      ["Why does moving goods by rail help the environment?", ["Trains are faster than planes", "It uses more oil", "Roads are closed", "It saves fuel and cuts carbon dioxide"], 3, "Moving goods by rail saves fuel and cuts carbon dioxide emissions.", ["inference", "environment"]],
      ["The carbon dioxide saved is compared to planting how many trees?", ["About 84 lakh", "About 21 crore", "About 40 million", "About 5,451"], 0, "It is like planting about 84 lakh trees.", ["detail", "numbers"]],
    ],
  },
  {
    key: "pm-setu-iti", grade: 9,
    headline: "Agreements signed to upgrade ITIs under PM-SETU",
    eventDate: "2026-12-09", publisher: "Press Information Bureau (Ministry of Skill Development and Entrepreneurship)", url: PIB(2347377),
    passage: [
      "Four agreements have been signed to upgrade government Industrial Training Institutes, or ITIs, under the PM-SETU scheme. ITIs train young people in practical job skills. The total money approved for these projects is ₹955 crore.",
      "The projects are for groups of ITIs in Barbil in Odisha, Meerut in Uttar Pradesh, and Srinagar and Jammu in Jammu & Kashmir. Each group has an industry partner. The agreements were signed at Kaushal Bhawan in New Delhi.",
      "For each group, a special company will be set up to run the project. The industry partner will own 51% of it. The Government of India and the state or UT government will each own 24.5%. The partners plan to improve training in fields like healthcare, medicines, defence electronics and manufacturing.",
    ],
    questions: [
      ["What does ITI stand for?", ["Indian Technology Institute", "Industrial Training Institute", "International Trade Institute", "Indian Teachers' Institute"], 1, "ITI stands for Industrial Training Institute.", ["vocabulary"]],
      ["What is the total money approved for the four projects?", ["₹95 crore", "₹240 crore", "₹955 crore", "₹9,550 crore"], 2, "The total money approved is ₹955 crore.", ["detail", "numbers"]],
      ["What share of each special company will the industry partner own?", ["24.5%", "49%", "100%", "51%"], 3, "The industry partner will own 51%.", ["detail", "numbers"]],
      ["Which of these cities has an ITI group under these agreements?", ["Meerut", "Indore", "Kochi", "Nagpur"], 0, "The groups are in Barbil, Meerut, Srinagar and Jammu.", ["detail", "places"]],
      ["Why are ITIs important?", ["They host sports events", "They train young people in practical job skills", "They build roads", "They run hospitals"], 1, "ITIs train young people in practical job skills.", ["inference", "education"]],
    ],
  },
  {
    key: "sahayata-setu-2026", grade: 9,
    headline: "Air Force holds disaster relief exercise Sahayata Setu 2026",
    eventDate: "2026-11-19", publisher: "Press Information Bureau (Ministry of Defence)", url: PIB(2338644),
    passage: [
      "The Indian Air Force held a multinational exercise called Sahayata Setu 2026 at Air Force Station Jamnagar. It ran from 17 to 19 November 2026. The exercise focused on Humanitarian Assistance and Disaster Relief, or HADR. This means helping people quickly after floods, storms, earthquakes and other disasters.",
      "Teams from national agencies and friendly foreign countries took part. There was a seminar, a planning exercise around a table, a display of equipment and a final demonstration in which many agencies worked together.",
      "Chief of Defence Staff General N S Raja Subramani was the chief guest. He said disaster relief needs a whole-of-nation approach, where all parts of the country work together. He also said India acts as a first responder in its region.",
    ],
    questions: [
      ["What is the name of the exercise?", ["Sahayata Setu 2026", "Sagar Maitri", "Khelo India", "Swachh Vayu"], 0, "The exercise is called Sahayata Setu 2026.", ["detail"]],
      ["What does HADR stand for?", ["High Altitude Defence Response", "Humanitarian Assistance and Disaster Relief", "Health and Diet Research", "Harbour and Dock Repair"], 1, "HADR stands for Humanitarian Assistance and Disaster Relief.", ["vocabulary"]],
      ["Where was the exercise held?", ["Pune", "Leh", "Air Force Station Jamnagar", "Port Blair"], 2, "It was held at Air Force Station Jamnagar.", ["detail", "places"]],
      ["What does a whole-of-nation approach mean?", ["Only the army helps", "Each state works alone", "Only foreign countries help", "All parts of the country work together"], 3, "The passage explains it as all parts of the country working together.", ["inference", "vocabulary"]],
      ["For how many days did the exercise run?", ["Three", "One", "Seven", "Ten"], 0, "It ran from 17 to 19 November, which is three days.", ["calculation", "dates"]],
    ],
  },
  {
    key: "education-poverty-dialogue", grade: 9,
    headline: "Ministry of Education holds dialogue on education and poverty",
    eventDate: "2026-12-09", publisher: "Press Information Bureau (Ministry of Education)", url: PIB(2347349),
    passage: [
      "The Ministry of Education held a dialogue in New Delhi on how education helps reduce poverty. Education Minister Pralhad Joshi said about 50 crore people have come out of poverty in the last 12 years.",
      "He mentioned a World Bank report from October 2026. It said India was among the countries where poverty fell the fastest. He also noted that India's economy grew by 7.9% in the second quarter of 2026-27.",
      "Minister of State Dr. Sukanta Majumdar said education is a key tool to fight poverty. A short film called \"Seedhi\" showed real stories of change through education. Leaders of IITs, NITs, IIMs, Kendriya Vidyalayas and Navodaya Vidyalayas attended. They discussed how to reach more students, improve learning, include everyone and prepare young people for jobs.",
    ],
    questions: [
      ["What was the dialogue about?", ["How education helps reduce poverty", "New sports schemes", "Space research", "Railway safety"], 0, "The dialogue was on how education helps reduce poverty.", ["detail", "education"]],
      ["How many people came out of poverty in the last 12 years, according to the minister?", ["About 5 crore", "About 50 lakh", "About 50 crore", "About 500 crore"], 2, "He said about 50 crore people have come out of poverty.", ["detail", "numbers"]],
      ["Which organisation's report did the minister mention?", ["UNESCO", "The World Bank", "WHO", "ISRO"], 1, "He mentioned a World Bank report from October 2026.", ["detail", "world"]],
      ["By how much did the economy grow in the second quarter of 2026-27?", ["5.2%", "12%", "50%", "7.9%"], 3, "India's economy grew by 7.9% in that quarter.", ["detail", "economy"]],
      ["What was the short film called?", ["Seedhi", "Samvidhan", "Sagarmala", "Setu"], 0, "The film was called \"Seedhi\".", ["detail"]],
    ],
  },

  // ------------------------------------------------------------------ Class 10
  {
    key: "copra-msp-2027", grade: 10,
    headline: "Cabinet raises the minimum support price for copra",
    eventDate: "2026-12-09", publisher: "Press Information Bureau (Cabinet Committee on Economic Affairs)", url: PIB(2347522),
    passage: [
      "The Cabinet Committee on Economic Affairs has approved the minimum support price, or MSP, for copra for the 2027 season. Copra is dried coconut. An MSP is the lowest price at which the government agrees to buy a crop, so farmers are protected if market prices fall.",
      "The MSP for milling copra is now ₹12,428 per quintal, and for ball copra it is ₹12,917 per quintal. That is ₹401 and ₹417 more per quintal than last season. Since 2014, the MSP for milling copra has risen by 137%, from ₹5,250 per quintal.",
      "The government says the higher price will give growers better returns and encourage more production. It follows a 2018-19 Budget promise to set MSPs at least 1.5 times the average cost of production. NAFED and NCCF will continue to buy copra for the government under the Price Support Scheme.",
    ],
    questions: [
      ["What is copra?", ["Dried coconut", "A type of rice", "Raw cotton", "Sugarcane juice"], 0, "The passage explains that copra is dried coconut.", ["vocabulary", "agriculture"]],
      ["What is a minimum support price?", ["The highest price a shop can charge", "The lowest price at which the government agrees to buy a crop", "A tax on farmers", "The price of seeds"], 1, "An MSP is the lowest price at which the government agrees to buy a crop.", ["vocabulary", "economy"]],
      ["What is the new MSP for milling copra per quintal?", ["₹5,250", "₹12,917", "₹12,428", "₹401"], 2, "The MSP for milling copra is ₹12,428 per quintal.", ["detail", "numbers"]],
      ["By what percentage has the milling copra MSP risen since 2014?", ["37%", "100%", "150%", "137%"], 3, "It has risen by 137% since 2014.", ["detail", "numbers"]],
      ["The 2018-19 Budget promised MSPs of at least how many times the average cost of production?", ["1.5 times", "2 times", "1 time", "3 times"], 0, "The promise was to set MSPs at least 1.5 times the average cost of production.", ["detail", "economy"]],
    ],
  },
  {
    key: "caqm-enforcement-ncr", grade: 10,
    headline: "Air quality commission reviews pollution checks in the NCR",
    eventDate: "2026-12-01", publisher: "Press Information Bureau (Ministry of Environment, Forest and Climate Change)", url: PIB(2344502),
    passage: [
      "The Commission for Air Quality Management, or CAQM, works to reduce air pollution in the National Capital Region and nearby areas. At its 144th Enforcement Task Force meeting on 1 December 2026, it reviewed checks done from 10 to 23 November.",
      "In those two weeks, 51 inspections were carried out at factories, construction sites and diesel generator sets. They found 24 violations. Action was proposed against several units, including closing some factories and construction sites. Twenty-four flying squads were also sent to areas where crop stubble is burnt.",
      "Since it began, CAQM's flying squads have inspected 29,092 units and sites across the region. This led to 1,858 closure orders. Units must fix the problems before they are allowed to reopen. So far, 1,515 have been allowed to reopen after showing that they follow the rules.",
    ],
    questions: [
      ["What does CAQM work to reduce?", ["Traffic jams", "Air pollution", "Water shortage", "Noise in schools"], 1, "CAQM works to reduce air pollution in the NCR and nearby areas.", ["detail", "environment"]],
      ["How many inspections were done from 10 to 23 November?", ["24", "144", "51", "1,858"], 2, "51 inspections were carried out in those two weeks.", ["detail", "numbers"]],
      ["How many units and sites have the flying squads inspected in total?", ["29,092", "1,515", "1,858", "2,909"], 0, "The flying squads have inspected 29,092 units and sites.", ["detail", "numbers"]],
      ["Why were some flying squads sent to farm areas?", ["To sell crops", "To plant trees", "To build roads", "Because crop stubble is burnt there"], 3, "They were sent to areas where crop stubble is burnt.", ["inference", "environment"]],
      ["What must closed units do before they can reopen?", ["Pay a visit fee", "Fix the problems and follow the rules", "Change their name", "Move to another city"], 1, "Units must fix the problems and show they follow the rules before reopening.", ["inference"]],
    ],
  },
  {
    key: "mdoner-schemes-2026", grade: 10,
    headline: "₹30,000 crore approved for North Eastern Region schemes",
    eventDate: "2026-12-09", publisher: "Press Information Bureau (Ministry of Development of North Eastern Region)", url: PIB(2347482),
    passage: [
      "The Union Cabinet has approved the continuation of the Ministry of Development of North Eastern Region's central schemes from 2026-27 to 2030-31. This period matches the cycle of the 16th Finance Commission.",
      "The schemes are PM-DevINE 2.0, the schemes of the North Eastern Council, and a Special Development Package. The total outlay is ₹30,000 crore. Of this, ₹20,000 crore is the starting amount, and another ₹10,000 crore may be considered in the third year. All three schemes are fully paid for by the central government.",
      "The schemes cover all eight North Eastern states: Arunachal Pradesh, Assam, Manipur, Meghalaya, Mizoram, Nagaland, Sikkim and Tripura. They aim to speed up roads and other infrastructure, create jobs and support local businesses. The government says continuing them is needed to finish ongoing projects. Projects will be tracked using tools like PM Gati Shakti and geo-tagging.",
    ],
    questions: [
      ["What is the total outlay approved for the schemes?", ["₹10,000 crore", "₹20,000 crore", "₹30,000 crore", "₹3,000 crore"], 2, "The total outlay is ₹30,000 crore.", ["detail", "numbers"]],
      ["How many states do the schemes cover?", ["Six", "Seven", "Eight", "Nine"], 2, "They cover all eight North Eastern states.", ["detail", "geography"]],
      ["Which of these is one of the schemes?", ["PM-DevINE 2.0", "Sagarmala 2.0", "PM-SETU", "Khelo India"], 0, "PM-DevINE 2.0 is one of the three schemes.", ["detail", "government"]],
      ["Who pays for these schemes?", ["The states pay half", "Private companies", "Foreign banks", "The central government pays fully"], 3, "All three schemes are fully paid for by the central government.", ["detail", "economy"]],
      ["Why does the government say the schemes must continue?", ["To start a new state", "To finish ongoing projects", "To close old roads", "To reduce jobs"], 1, "The government says continuing them is needed to finish ongoing projects.", ["inference", "government"]],
    ],
  },
  {
    key: "human-rights-day-2026", grade: 10,
    headline: "NHRC message for Human Rights Day 2026",
    eventDate: "2026-12-09", publisher: "Press Information Bureau (National Human Rights Commission)", url: PIB(2347521),
    passage: [
      "Human Rights Day is observed every year on 10 December. It marks the day in 1948 when the United Nations General Assembly adopted the Universal Declaration of Human Rights. The theme for 2026 is \"Making Humanity Together\".",
      "On the eve of the day, Justice V. Ramasubramanian, Chairperson of the National Human Rights Commission, shared a message. He described human rights as a shared story, a shared strength and a shared future. He said India's Constitution gives a strong framework for protecting rights, built on justice, liberty, equality and fraternity.",
      "The message explained the Commission's work. It looks into complaints, can act on its own, reviews safeguards, gives advice, does research and spreads awareness. It works with governments, state commissions and citizens' groups. The Chairperson asked everyone to respect human dignity, including in everyday behaviour.",
    ],
    questions: [
      ["On which date is Human Rights Day observed?", ["10 December", "26 November", "3 December", "4 December"], 0, "Human Rights Day is observed every year on 10 December.", ["detail", "dates"]],
      ["What was adopted by the UN General Assembly in 1948?", ["The Constitution of India", "The Universal Declaration of Human Rights", "The Paris Agreement", "The UN Charter on Oceans"], 1, "In 1948 the UN General Assembly adopted the Universal Declaration of Human Rights.", ["detail", "history"]],
      ["What is the theme for 2026?", ["Rights for All", "Peace Everywhere", "Making Humanity Together", "Equal Futures"], 2, "The 2026 theme is \"Making Humanity Together\".", ["detail"]],
      ["Which values does the Constitution's framework rest on, according to the message?", ["Speed, size and strength", "Trade, travel and tourism", "Sports, science and skills", "Justice, liberty, equality and fraternity"], 3, "The message names justice, liberty, equality and fraternity.", ["detail", "civics"]],
      ["What did the Chairperson ask everyone to do?", ["Respect human dignity, including in everyday behaviour", "Stop voting", "Write to the United Nations", "Close all commissions"], 0, "He asked everyone to respect human dignity, including in everyday behaviour.", ["inference", "civics"]],
    ],
  },
  {
    key: "science-poverty-event", grade: 10,
    headline: "Science ministries to celebrate science's role in reducing poverty",
    eventDate: "2026-12-01", publisher: "Press Information Bureau (Ministry of Science & Technology)", url: PIB(2344307),
    passage: [
      "India's science ministries and departments will hold a joint programme on 17 December. It will show how science, technology and new ideas have helped India's economy grow and helped reduce poverty, as the country marks 50 crore people coming out of poverty.",
      "The plan was announced at a review meeting chaired by Minister Dr. Jitendra Singh. Leaders of the Department of Science and Technology, the Department of Biotechnology, CSIR, the Ministry of Earth Sciences and the Department of Space attended. Examples of science helping people include farming, fishing, preparing for disasters, adding value to crops and turning waste into wealth.",
      "The meeting also reviewed plans for the India International Science Festival 2026. It will now be held for four days, from 21 to 24 December 2026.",
    ],
    questions: [
      ["On which date will the joint programme be held?", ["17 December", "21 December", "1 December", "24 December"], 0, "The joint programme will be held on 17 December.", ["detail", "dates"]],
      ["What will the programme show?", ["How sports build fitness", "How science and technology helped growth and reduced poverty", "How to build ships", "How films are made"], 1, "It will show how science and technology helped the economy grow and reduce poverty.", ["detail", "science"]],
      ["Who chaired the review meeting?", ["The Prime Minister", "The President", "Dr. Jitendra Singh", "A state chief minister"], 2, "The meeting was chaired by Minister Dr. Jitendra Singh.", ["detail", "people"]],
      ["Which of these is an example of science helping people, given in the passage?", ["Making films", "Building malls", "Selling cars", "Turning waste into wealth"], 3, "The passage lists turning waste into wealth as an example.", ["detail", "science"]],
      ["For how many days will IISF 2026 be held?", ["Four", "Two", "Seven", "Ten"], 0, "It will be held for four days, from 21 to 24 December 2026.", ["detail", "numbers"]],
    ],
  },
];

// ---------------------------------------------------------------------------- picking

const LETTERS: OptionId[] = ["a", "b", "c", "d"] as OptionId[];

/** Turn a lesson into a Current Affairs quiz set for a date. Options keep their written order. */
export function demoLessonToSet(l: DemoLesson, date: string): QuizSet {
  const id = `g${l.grade}-${date}-current-affairs`;
  const intro: CurrentAffairsIntro = {
    kind: "current-affairs",
    headline: l.headline,
    eventDate: l.eventDate,
    source: { name: l.publisher, url: l.url },
    passage: l.passage,
  };
  const questions: Question[] = l.questions.map(([prompt, opts, correct, explanation, tags], i) => {
    const options: Option[] = opts.map((text, j) => ({ id: LETTERS[j], text }));
    return {
      id: `${id}-q${i + 1}`,
      prompt,
      options,
      correctOptionId: LETTERS[correct],
      explanation,
      tags,
      topic: i % 2 ? { id: "ca-comprehension", label: "Reading for detail" } : { id: "ca-news", label: "Current affairs" },
    };
  });
  return { id, version: 1, grade: l.grade, date, kind: "current-affairs", status: "approved", title: l.headline, intro, questions };
}

/**
 * Pick the next lesson for a class: the first one not used in the last week
 * (by headline), skipping the one shown right now so "Regenerate" changes it.
 * When all 5 have been used, the cycle starts again from the oldest.
 * `isValid` is the publish check (question rules + class reading level).
 */
export function pickDemoLesson(grade: number, recentTitles: string[], currentTitle: string | null, isValid: (set: QuizSet) => boolean, date: string): QuizSet | null {
  const pool = DEMO_LESSONS.filter((l) => l.grade === grade);
  if (!pool.length) return null;
  const unused = pool.filter((l) => !recentTitles.includes(l.headline) && l.headline !== currentTitle);
  // Oldest-used first: recentTitles is newest-first, so reverse it.
  const byAge = [...recentTitles].reverse();
  const reuse = pool.filter((l) => l.headline !== currentTitle).sort((a, b) => byAge.indexOf(a.headline) - byAge.indexOf(b.headline));
  for (const l of [...unused, ...reuse]) {
    const set = demoLessonToSet(l, date);
    if (isValid(set)) return set;
  }
  return null;
}

/** The same publish check as AI lessons: question rules, a PIB source, and the class reading level. */
export function demoSetProblems(set: QuizSet): string[] {
  const intro = set.intro as CurrentAffairsIntro;
  const texts = [set.title, ...set.questions.flatMap((q) => [q.prompt, ...q.options.map((o) => o.text)])];
  return [
    ...validateQuestions(set).map((x) => x.message),
    ...(isPibUrl(intro.source.url ?? "") ? [] : ["source is not a PIB link"]),
    ...gradeLevelProblems(set.grade, intro.passage, texts).map((x) => `${x.field}: ${x.message}`),
  ];
}

/** Entry point for src/server/daily.ts: a checked lesson for this class and date, or null (no lessons for this class). */
export function demoCurrentAffairs(grade: number, date: string, recentTitles: string[], currentTitle: string | null): QuizSet | null {
  return pickDemoLesson(grade, recentTitles, currentTitle, (set) => demoSetProblems(set).length === 0, date);
}
