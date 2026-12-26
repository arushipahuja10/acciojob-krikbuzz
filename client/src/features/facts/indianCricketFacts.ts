export const INDIAN_CRICKET_FACTS: string[] = [
  'Sachin Tendulkar is the only cricketer in history to score 100 international centuries (51 in Tests, 49 in ODIs).',
  'In 1999, Anil Kumble became only the second bowler ever—after Jim Laker—to take all 10 wickets in a single Test innings (10/74 vs Pakistan at Feroz Shah Kotla).',
  'India won its first Test match ever in 1952 against England at Madras (Chennai), nearly 20 years after playing its inaugural Test at Lord’s in 1932.',
  'Kapil Dev’s unbeaten 175* against Zimbabwe in the 1983 World Cup happened when India were reeling at 17/5—and it was never broadcast on TV due to a BBC strike.',
  'MS Dhoni is the only captain in cricket history to win all three major ICC white-ball trophies: the 2007 T20 World Cup, 2011 ODI World Cup, and 2013 Champions Trophy.',
  'Virender Sehwag was the first Indian to score a Test triple century (309 vs Pakistan in Multan, 2004) and later added a second triple (319 vs South Africa).',
  'Rohit Sharma holds the highest individual ODI score of all time: 264 off 173 balls against Sri Lanka at Eden Gardens in 2014.',
  'Virat Kohli is the fastest batter to reach 8,000, 9,000, 10,000, 11,000, 12,000, and 13,000 ODI runs, and holds the all-time record of 50+ ODI centuries.',
  'Yuvraj Singh hit 6 sixes in an over off Stuart Broad during the 2007 ICC World T20—and reached his 50 in just 12 balls, a T20I record that stood for 16 years.',
  'India’s 2001 Eden Gardens Test win against Australia is only the third time in Test history a team won after being asked to follow on (led by VVS Laxman’s 281 and Rahul Dravid’s 180).',
  'Lala Amarnath scored India’s very first Test century on debut against England in Bombay (Mumbai) in December 1933.',
  'Jasprit Bumrah became the first Asian bowler to take 5-wicket hauls in Test matches in South Africa, England, and Australia in the same calendar year (2018).',
  'Before 1983, India had won only a single match across the first two Cricket World Cups (against East Africa in 1975).',
  'Sunil Gavaskar was the first batter in Test history to cross 10,000 Test runs, reaching the milestone against Pakistan in Ahmedabad in March 1987.',
  'Smriti Mandhana became the first Indian woman to score a century in all three formats (Tests, ODIs, and T20Is) during the 2024–25 season.',
  'Jhulan Goswami retired in 2022 as the all-time leading wicket-taker in Women’s ODIs with 255 wickets.',
  'Harbhajan Singh took India’s first-ever Test hat-trick in March 2001 at Eden Gardens against Australia, dismissing Ricky Ponting, Adam Gilchrist, and Shane Warne.',
  'Mithali Raj is the highest run-scorer in Women’s international cricket history and led India to two ODI World Cup finals (2005 and 2017).',
  'Cheteshwar Pujara faced 525 balls in a single Test innings against Australia in Ranchi (2017)—the most balls faced by an Indian batter in a Test innings.',
  'Bapu Nadkarni bowled 21 consecutive maiden overs (131 dot balls in a row) against England in Madras in January 1964, finishing with figures of 32-27-5-0.',
  'India’s unbeaten triumph in the 2024 ICC Men’s T20 World Cup ended an 11-year ICC trophy wait, with Jasprit Bumrah averaging 8.26 across the tournament.',
  'Rishabh Pant became the first Indian wicketkeeper to score Test centuries in both England and Australia.',
  'Ravichandran Ashwin was the fastest Indian bowler to reach 300, 350, 400, 450, and 500 Test wickets.',
  'In the 2021 Gabba Test, a depleted Indian side ended Australia’s 32-year unbeaten streak at Brisbane by chasing 328 on Day 5.',
  'Sourav Ganguly and Rahul Dravid hold the highest partnership for India in World Cup history: 318 runs against Sri Lanka at Taunton in 1999.',
];

export function getNextFactIndex(currentIndex: number | null): number {
  if (INDIAN_CRICKET_FACTS.length <= 1) return 0;
  let next = Math.floor(Math.random() * INDIAN_CRICKET_FACTS.length);
  while (next === currentIndex) {
    next = Math.floor(Math.random() * INDIAN_CRICKET_FACTS.length);
  }
  return next;
}
