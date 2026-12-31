import type { Book, Chapter, ContentBlock } from '../types/books';
import { buildIndexedBlocks } from '../utils/paginator';

function makeChapter(
  id: string,
  title: string,
  rawBlocks: Array<{ type: ContentBlock['type']; runs: ContentBlock['runs'] }>,
): Chapter {
  const { blocks, totalChars } = buildIndexedBlocks(rawBlocks);
  return { id, title, blocks, totalChars };
}

export const SAMPLE_BOOKS: Book[] = [
  {
    id: 'pride-and-prejudice',
    title: 'Pride and Prejudice',
    author: 'Jane Austen',
    subtitle: 'A Novel in Three Volumes',
    description:
      'Set in the quiet drawing rooms and sweeping estates of Regency England, Jane Austen traces the spirited spar between Elizabeth Bennet and the enigmatic Mr. Darcy—a sharp comedy of manners, first impressions, and hard-won understanding.',
    year: '1813',
    language: 'English',
    publisher: 'Public Domain Classics',
    coverUrl: '/src/assets/images/cover_pride_prejudice_1798708081219.jpg',
    coverScale: 1.12,
    ambientColor: '146, 158, 128',
    addedAt: 1700000005000,
    chapters: [
      makeChapter('pp-1', 'Chapter I · Netherfield Park', [
        { type: 'heading', runs: [{ text: 'Chapter I' }] },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'It is a truth universally acknowledged, that a single man in possession of a good fortune, must be in want of a wife. However little known the feelings or views of such a man may be on his first entering a neighbourhood, this truth is so well fixed in the minds of the surrounding families, that he is considered the rightful property of some one or other of their daughters.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            { text: '“My dear Mr. Bennet,” said his lady to him one day, “have you heard that Netherfield Park is let at last?”' },
          ],
        },
        {
          type: 'paragraph',
          runs: [{ text: 'Mr. Bennet replied that he had not.' }],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: '“But it is,” returned she; “for Mrs. Long has just been here, and she told me all about it.” Mr. Bennet made no answer.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: '“Do you not want to know who has taken it?” cried his wife impatiently. “You want to tell me, and I have no objection to hearing it.” This was invitation enough.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: '“Why, my dear, you must know, Mrs. Long says that Netherfield is taken by a young man of large fortune from the north of England; that he came down on Monday in a chaise and four to see the place, and was so much delighted with it, that he agreed with Mr. Morris immediately; that he is to take possession before Michaelmas, and some of his servants are to be in the house by the end of next week.”',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            { text: '“What is his name?” “Bingley.” “Is he married or single?” “Oh! Single, my dear, to be sure! A single man of large fortune; four or five thousand a year. What a fine thing for our girls!”' },
          ],
        },
        { type: 'scene-break', runs: [{ text: '•  •  •' }] },
        {
          type: 'paragraph',
          runs: [
            {
              text: '“Design! Nonsense, how can you talk so! But it is very likely that he ',
            },
            { text: 'may', style: 'italic' },
            {
              text: ' fall in love with one of them, and therefore you must visit him as soon as he comes.”',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: '“I see no occasion for that. You and the girls may go, or you may send them by themselves, which perhaps will be still better, for as you are as handsome as any of them, Mr. Bingley may like you the best of the party.”',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'Mr. Bennet was so odd a mixture of quick parts, sarcastic humour, reserve, and caprice, that the experience of three-and-twenty years had been insufficient to make his wife understand his character. Her mind was less difficult to develop. She was a woman of mean understanding, little information, and uncertain temper. When she was discontented, she fancied herself nervous. The business of her life was to get her daughters married; its solace was visiting and news.',
            },
          ],
        },
      ]),
      makeChapter('pp-2', 'Chapter II · The Assembly', [
        { type: 'heading', runs: [{ text: 'Chapter II' }] },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'Mr. Bennet was among the earliest of those who waited on Mr. Bingley. He had always intended to visit him, though to the last always assuring his wife that he should not go; and till the evening after the visit was paid she had no knowledge of it. It was then disclosed in the following manner.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'Observing his second daughter employed in trimming a hat, he suddenly addressed her with: “I hope Mr. Bingley will like it, Lizzy.”',
            },
          ],
        },
        {
          type: 'blockquote',
          runs: [
            {
              text: '“We are not in a way to know what Mr. Bingley likes,” said her mother resentfully, “since we are not to visit.”',
              style: 'italic',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: '“But you forget, mamma,” said Elizabeth, “that we shall meet him at the assemblies, and that Mrs. Long promised to introduce him.”',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'The astonishment of the ladies was just what he wished; that of Mrs. Bennet perhaps surpassing the rest; though, when the first tumult of joy was over, she began to declare that it was what she had expected all the while. The evening passed off in quiet anticipation of the forthcoming ball at Meryton, where carriages would roll down the lane beneath late autumn stars and every eye would turn toward the newcomers from Netherfield.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'Mr. Bingley was good-looking and gentlemanlike; he had a pleasant countenance, and easy, unaffected manners. His sisters were fine women, with an air of decided fashion. His friend Mr. Darcy soon drew the attention of the room by his fine, tall person, handsome features, noble mien, and the report which was in general circulation within five minutes after his entrance, of his having ten thousand a year.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'The gentlemen pronounced him to be a fine figure of a man, the ladies declared he was much handsomer than Mr. Bingley, and he was looked at with great admiration for about half the evening, till his manners gave a disgust which turned the tide of his popularity; for he was discovered to be proud; to be above his company, and above being pleased; and not all his large estate in Derbyshire could then save him from having a most forbidding, disagreeable countenance.',
            },
          ],
        },
      ]),
      makeChapter('pp-3', 'Chapter III · First Impressions', [
        { type: 'heading', runs: [{ text: 'Chapter III' }] },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'Elizabeth Bennet had been obliged, by the scarcity of gentlemen, to sit down for two dances; and during part of that time, Mr. Darcy had been standing near enough for her to hear a conversation between him and Mr. Bingley, who came from the dance for a few minutes, to press his friend to join it.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: '“Come, Darcy,” said he, “I must have you dance. I hate to see you standing about by yourself in this stupid manner. You had much better dance.”',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: '“I certainly shall not. You know how I detest it, unless I am particularly acquainted with my partner. At such an assembly as this it would be insupportable. Your sisters are engaged, and there is not another woman in the room whom it would not be a punishment to me to stand up with.”',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'Mr. Darcy turned, and for a moment caught Elizabeth’s eye as he added coolly, “She is tolerable, but not handsome enough to tempt me; I am in no humour at present to give consequence to young ladies who are slighted by other men.”',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'Mr. Darcy walked off; and Elizabeth remained with no very cordial feelings toward him. She told the story, however, with great spirit among her friends; for she had a lively, playful disposition, which delighted in anything ridiculous.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'Between Longbourn and Netherfield, the lanes grew bright with pale October light. Little did either suspect how swiftly pride would yield to humility, or how deeply a single autumn acquaintance would redraw the quiet contours of their lives.',
            },
          ],
        },
      ]),
    ],
    toc: [
      { title: 'Chapter I · Netherfield Park', chapterIndex: 0 },
      { title: 'Chapter II · The Assembly', chapterIndex: 1 },
      { title: 'Chapter III · First Impressions', chapterIndex: 2 },
    ],
  },
  {
    id: 'picture-of-dorian-gray',
    title: 'The Picture of Dorian Gray',
    author: 'Oscar Wilde',
    description:
      'In a sunlit London studio heavy with the scent of roses, Basil Hallward paints a portrait so arresting that young Dorian Gray whispers a fateful wish—that the canvas should bear the weight of time while he remains forever untouched.',
    year: '1890',
    language: 'English',
    publisher: 'Public Domain Classics',
    coverUrl: '/src/assets/images/cover_dorian_gray_1798708082717.jpg',
    ambientColor: '48, 86, 72',
    addedAt: 1700000004000,
    chapters: [
      makeChapter('dg-1', 'Chapter I · The Studio', [
        { type: 'heading', runs: [{ text: 'Chapter I' }] },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'The studio was filled with the rich odour of roses, and when the light summer wind stirred amidst the trees of the garden, there came through the open door the heavy scent of the lilac, or the more delicate perfume of the pink-flowering thorn.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'From the corner of the divan of Persian saddle-bags on which he was lying, smoking, as was his custom, innumerable cigarettes, Lord Henry Wotton could just catch the gleam of the honey-sweet and honey-coloured blossoms of a laburnum, whose tremulous branches seemed hardly able to bear the burden of a beauty so flamelike as theirs; and now and then the fantastic shadows of birds in flight flitted across the long tussore-silk curtains that were stretched in front of the huge window, producing a kind of momentary Japanese effect.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'The sullen murmur of the bees shouldering their way through the long unmown grass, or circling with monotonous insistence round the dusty gilt horns of the straggling woodbine, seemed to make the stillness more oppressive. The dim roar of London was like the bourdon note of a distant organ.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'In the centre of the room, clamped to an upright easel, stood the full-length portrait of a young man of extraordinary personal beauty, and in front of it, some little distance away, was sitting the artist himself, Basil Hallward, whose sudden disappearance some years ago caused, at the time, such public excitement.',
            },
          ],
        },
        { type: 'scene-break', runs: [{ text: '•  •  •' }] },
        {
          type: 'paragraph',
          runs: [
            {
              text: '“It is your best work, Basil, the best thing you have ever done,” said Lord Henry languidly. “You must certainly send it next year to the Grosvenor. The Academy is too large and too vulgar.”',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: '“I don’t think I shall send it anywhere,” he answered, tossing his head back in that odd way that used to make his friends laugh at him at Oxford. “No, I won’t send it anywhere.”',
            },
          ],
        },
        {
          type: 'blockquote',
          runs: [
            {
              text: '“There is only one thing in the world worse than being talked about, and that is not being talked about.”',
              style: 'italic',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: '“I have put too much of myself into it,” Basil confessed quietly, glancing back at the canvas bathed in shifting afternoon gold. Every brushstroke seemed to breathe with the fragile permanence of youth held captive inside a gilded frame.',
            },
          ],
        },
      ]),
      makeChapter('dg-2', 'Chapter II · The Portrait', [
        { type: 'heading', runs: [{ text: 'Chapter II' }] },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'When Dorian Gray entered the room, the sunlight seemed to settle warmly upon his shoulders. He paused beside the tall easel, studying his own likeness for a long silence while the distant bells of Mayfair chimed the hour.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'The sense of his own beauty came on him like a revelation. He had never felt it before. Basil Hallward’s compliments had seemed to him to be merely the charming exaggeration of friendship. He had listened to them, laughed at them, forgotten them. They had not influenced his nature.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'Then had come Lord Henry Wotton with his strange panegyric on youth, his terrible warning of its brevity. That had stirred him at the time, and now, as he stood gazing at the shadow of his own loveliness, the full reality of the description flashed across him.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: '“How sad it is!” murmured Dorian Gray, with his eyes still fixed upon his own portrait. “How sad it is! I shall grow old, and horrible, and dreadful. But this picture will remain always young. It will never be older than this particular day of June. If it were only the other way! If it were I who was to be always young, and the picture that was to grow old!”',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'Outside, the summer wind rustled softly through the garden leaves, carrying the faint sweetness of roses into the shadowed room where neither painter nor sitter yet realized what quiet bargain had just been spoken aloud.',
            },
          ],
        },
      ]),
    ],
    toc: [
      { title: 'Chapter I · The Studio', chapterIndex: 0 },
      { title: 'Chapter II · The Portrait', chapterIndex: 1 },
    ],
  },
  {
    id: 'meditations',
    title: 'Meditations',
    author: 'Marcus Aurelius',
    subtitle: 'Notes to Himself',
    description:
      'Written by candlelight in military tents along the Danube frontier, these intimate private reflections of a Roman emperor endure as one of history’s clearest guides to stillness, duty, and inner resilience.',
    year: 'c. 180 AD',
    language: 'English',
    publisher: 'Public Domain Classics',
    coverUrl: '/src/assets/images/cover_meditations_1798708084882.jpg',
    ambientColor: '164, 148, 122',
    addedAt: 1700000003000,
    chapters: [
      makeChapter('med-1', 'Book Two · On the River Gran', [
        { type: 'heading', runs: [{ text: 'Book Two' }] },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'Begin the morning by saying to thyself, I shall meet with the busy-body, the ungrateful, arrogant, deceitful, envious, unsocial. All these things happen to them by reason of their ignorance of what is good and evil.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'But I who have seen the nature of the good that it is beautiful, and of the bad that it is ugly, and the nature of him who does wrong, that it is akin to me—not only of the same blood or seed, but that it participates in the same intelligence and the same portion of the divinity—I can neither be injured by any of them, for no one can fix on me what is ugly.',
            },
          ],
        },
        {
          type: 'blockquote',
          runs: [
            {
              text: '“Let it make no difference to thee whether thou art cold or warm, if thou art doing thy duty; and whether thou art drowsy or satisfied with sleep.”',
              style: 'italic',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'Every moment think steadily as a Roman and a man to do what thou hast in hand with perfect and simple dignity, and feeling of affection, and freedom, and justice; and to give thyself relief from all other thoughts.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'Do not disturb thyself. For all things are according to the nature of the universal; and in a little time thou wilt be nobody and nowhere, like Hadrian and Augustus. Then fix thy eyes steadily on thy business, remembering that it is thy duty to be a good man.',
            },
          ],
        },
        { type: 'scene-break', runs: [{ text: '•  •  •' }] },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'Of human life the time is a point, and the substance is in a flux, and the perception dull, and the composition of the whole body subject to putrefaction, and the soul a whirl, and fortune hard to divine, and fame a thing devoid of judgment. What then is that which is able to conduct a man? One thing and only one, philosophy.',
            },
          ],
        },
      ]),
      makeChapter('med-2', 'Book Four · The Inner Citadel', [
        { type: 'heading', runs: [{ text: 'Book Four' }] },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'Men seek retreats for themselves, houses in the country, sea-shores, and mountains; and thou too art wont to desire such things very much. But this is altogether a mark of the most common sort of men, for it is in thy power whenever thou shalt choose to retire into thyself.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'Nowhere either with more quiet or more freedom from trouble does a man retire than into his own soul, particularly when he has within him such thoughts that by looking into them he is immediately in perfect tranquillity.',
            },
          ],
        },
        {
          type: 'blockquote',
          runs: [
            {
              text: '“The universe is transformation: life is opinion.”',
              style: 'italic',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'Take away thy opinion, and then there is taken away the complaint, “I have been harmed.” Take away the complaint, “I have been harmed,” and the harm is taken away. That which does not make a man worse than he was, also does not make his life worse.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'Look back over the past, with its changing empires that rose and fell, and you can foresee the future too. Its pattern will be the same, down to the last detail; for it cannot break step with the events of the present.',
            },
          ],
        },
      ]),
    ],
    toc: [
      { title: 'Book Two · On the River Gran', chapterIndex: 0 },
      { title: 'Book Four · The Inner Citadel', chapterIndex: 1 },
    ],
  },
  {
    id: 'walden',
    title: 'Walden',
    author: 'Henry David Thoreau',
    subtitle: 'Or, Life in the Woods',
    description:
      'Two quiet years beside a clear Massachusetts pond distilled into a lucid meditation on deliberate living, solitude, morning water, and the enduring rhythms of the natural world.',
    year: '1854',
    language: 'English',
    publisher: 'Public Domain Classics',
    coverUrl: '/src/assets/images/cover_walden_1798708084547.jpg',
    coverScale: 1.24,
    ambientColor: '94, 122, 138',
    addedAt: 1700000002000,
    chapters: [
      makeChapter('wal-1', 'Where I Lived, and What I Lived For', [
        { type: 'heading', runs: [{ text: 'Where I Lived, and What I Lived For' }] },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'When first I took up my abode in the woods, that is, began to spend my nights as well as days there, which, by accident, was on Independence Day, or the fourth of July, 1845, my house was not finished for winter, but was merely a defence against the rain, without plastering or chimney, the walls being of rough weather-stained boards, with wide chinks, which made it cool at night.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'The upright white hewn studs and freshly planed door and window casings gave it a clean and airy look, especially in the morning, when its timbers were saturated with dew, so that I fancied that by noon some sweet gum would exude from them.',
            },
          ],
        },
        {
          type: 'blockquote',
          runs: [
            {
              text: '“I went to the woods because I wished to live deliberately, to front only the essential facts of life, and see if I could not learn what it had to teach.”',
              style: 'italic',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'I wanted to live deep and suck out all the marrow of life, to live so sturdily and Spartan-like as to put to rout all that was not life, to cut a broad swath and shave close, to drive life into a corner, and reduce it to its lowest terms.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'Every morning was a cheerful invitation to make my life of equal simplicity, and I may say innocence, with Nature herself. I got up early and bathed in the pond; that was a religious exercise, and one of the best things which I did.',
            },
          ],
        },
      ]),
      makeChapter('wal-2', 'The Ponds', [
        { type: 'heading', runs: [{ text: 'The Ponds' }] },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'A lake is the landscape’s most beautiful and expressive feature. It is earth’s eye; looking into which the beholder measures the depth of his own nature. The fluviatile trees next the shore are the slender eyelashes which fringe it, and the wooded hills and cliffs around are its overhanging brows.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'In such a day, in September or October, Walden is a perfect forest mirror, set round with stones as precious to my eye as if fewer or rarer. Nothing so fair, so pure, and at the same time so large, as a lake, perchance, lies on the surface of the earth. Sky water.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'It is a mirror which no stone can crack, whose quicksilver will never wear off, whose gilding Nature continually repairs; no storms, no dust, can dim its surface ever fresh—a mirror in which all impurity presented to it sinks, swept and dusted by the sun’s hazy brush.',
            },
          ],
        },
      ]),
    ],
    toc: [
      { title: 'Where I Lived, and What I Lived For', chapterIndex: 0 },
      { title: 'The Ponds', chapterIndex: 1 },
    ],
  },
  {
    id: 'yellow-wallpaper',
    title: 'The Yellow Wallpaper',
    author: 'Charlotte Perkins Gilman',
    description:
      'Recorded as a series of hushed journal entries from a sunlit upstairs nursery, this haunting classic of nineteenth-century fiction explores solitude, perception, and the quiet insistence of the imagination.',
    year: '1892',
    language: 'English',
    publisher: 'Public Domain Classics',
    coverUrl: '/src/assets/images/cover_yellow_wallpaper_1798708085008.jpg',
    coverScale: 1.32,
    ambientColor: '176, 152, 108',
    addedAt: 1700000001000,
    chapters: [
      makeChapter('yw-1', 'Entry I · The Summer House', [
        { type: 'heading', runs: [{ text: 'The Summer House' }] },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'It is very seldom that mere ordinary people like John and myself secure ancestral halls for the summer. A colonial mansion, a hereditary estate, I would say a haunted house, and reach the height of romantic felicity—but that would be asking too much of fate.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'There is a delicious garden! I never saw such a garden—large and shady, full of box-bordered paths, and lined with long grape-covered arbors with seats under them. There were greenhouses, too, but they are all broken now.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'The room is a big, airy one, the whole floor nearly, with windows that look all ways, and air and sunshine galore. It was nursery first and then playroom and gymnasium, I should judge; for the windows are barred for little children, and there are rings and things in the walls.',
            },
          ],
        },
        {
          type: 'paragraph',
          runs: [
            {
              text: 'The color is repellent, almost revolting; a smouldering unclean yellow, strangely faded by the slow-turning sunlight. It is a dull yet lurid orange in some places, a sickly sulphur tint in others. Still, when the morning light slants cleanly across the plaster, I find myself tracing its sprawling curves from corner to sill.',
            },
          ],
        },
      ]),
    ],
    toc: [{ title: 'Entry I · The Summer House', chapterIndex: 0 }],
  },
];
