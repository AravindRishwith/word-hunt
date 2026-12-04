/*
 * Word Hunt - a larger everyday vocabulary for young learners.
 * The collection mixes familiar English words with foods, games, places and
 * festivals children may know in India. It is intentionally not an advanced
 * or exhaustive dictionary.
 */
(function (root) {
  'use strict';

  const groups = {
    Animals: `ant ape bat bee bird bull calf camel cat chick cow crab crow deer dog donkey duck eagle fish fox frog goat hen horse lamb lion lizard monkey mouse ox owl panda parrot penguin pig pony puppy rabbit rat sheep snail snake sparrow squirrel tiger tortoise turtle whale yak zebra kitten puppy buffalo peacock pigeon puppy puppy`,
    Food: `apple banana bean beans biscuit bread breakfast butter cabbage cake candy carrot cashew cereal cheese chilli chips chutney coconut corn curry curd dates dosa egg eggs flour grapes guava honey idli jam juice kiwi lemon lassi lime mango melon milk millet mint papad paneer papaya peach peanut pear peas pickle pineapple pizza plum poha pomegranate potato pumpkin pulao puri rice roti salad salt samosa sambar sandwich sesame soup spinach sugar sweet tamarind tea toast tomato upma vada watermelon wheat yoghurt yogurt almond amla apricot beetroot biscuit biryani jaggery jackfruit chikoo custard makhana noodles orange onion paratha payasam rasam raisins rava sabzi sauce soya strawberry tiffin uttapam`,
    School: `bag board book chalk chart class classmate clock crayon desk diary drawing eraser exam glue grade homework ink lesson library marker maths notebook paper pen pencil poem project quiz read ruler school schoolbag scissors slate story student study subject teacher test timetable uniform workbook write writing`,
    Home: `bed bell bin blanket bottle bowl broom brush bucket bulb candle carpet chair clock comb cup curtain cushion dish door drawer fan floor fork fridge gate glass hanger jar jug key kitchen knife lamp lock mat mirror mug napkin pan plate plug pillow pot roof room shelf soap sofa spoon stairs stove table tap towel tray tub vase wall watch window`,
    Family: `aunt aunty baby brother child cousin dada dadi dad daughter family father friend grandma grandpa mama mummy mom mother nana nani papa parent sister son uncle`,
    Nature: `air beach branch breeze bush cactus cave cloud coast dark day desert dew earth field fire flower forest grass hill island lake leaf light lightning moon mud mountain nest night ocean park pebble petal plant pond rainbow rain river rock root rose sand seed shadow sky soil star stone storm sun sunrise sunset tree valley waterfall wave weather wind`,
    Travel: `auto boat brake bridge bus cab car cycle driver ferry flight garage jeep metro pilot plane road rickshaw ride route scooter ship signal station taxi ticket tour train travel truck tyre van wheel zebra`,
    Sports: `athlete badminton ball baseball basketball bat batting bowling carrom champion chess coach cricket dance football game goal hockey kabaddi kick kho kho ludo medal race racket run runner skating soccer sport stadium swim swimming table tennis tag team tennis throw trophy volleyball yoga`,
    India: `bangle bazaar bindi chai chappal charkha chutney cricket diya diwali dupatta festival flag garba gudi holi india jhumka kabaddi kheer kurta ladoo lassi mandir mela mithai namaste nariyal rangoli rickshaw sari temple tilak toran yoga`,
    Actions: `act add ask bake bathe begin bend blink blow boil bounce bring brush build call carry catch change chase clap clean climb close colour come cook copy count cover crawl cry cut dance dig discover dive do draw drink drop dry eat enjoy explain fall feed feel fill find finish fix fly fold follow get give go grab greet grow guess help hide hit hold hop hug hurry imagine invite jump keep kick knock laugh learn leave lend lift like listen look love make match mix move nod open paint pass pause peel pick plant play point practise pray pour pull push read remember ride ring roll run save say see share shine show sing sit skate sleep smile solve speak spell spin split stand start stop study swim take talk teach thank think throw tickle tidy touch trace travel try turn use visit wait wake walk wash watch wave wear win wish work wrap write yell zoom`,
    Describing: `angry awake bad beautiful best big brave bright brown busy calm careful cheap clean clever cloudy cold cool cute dark deep delicious different difficult dry easy fair famous fast fine fresh friendly funny gentle glad good great green happy hard healthy helpful hot kind large late lazy light little long loud lovely lucky new nice noisy old orange patient pink polite pretty proud quick quiet ready red rich safe sad salty same shiny short shy silent simple slow small smart soft sour special spicy strong sweet tall tasty thin tiny tired warm weak wet white wide wise wonderful yellow young`,
    Body: `ankle arm back beard belly body bone cheek chest chin ear elbow eye face feet finger fist foot forehead hair hand head heart heel hip jaw knee leg lip nail neck nose palm shoulder skin smile stomach teeth toe tongue tooth tummy waist wrist`,
    Clothes: `apron belt blouse cap coat dress frock gloves gown hat jacket jeans kurta pants pyjama raincoat scarf shirt shoe shoes skirt slipper sock socks sweater tie top trousers uniform vest`,
    Colours: `amber black blue brown cream gold green grey gray indigo maroon navy orange pink purple red silver violet white yellow`,
    Time: `after afternoon ago april august calendar date day dawn december early evening february friday future hour january july june late march may midnight minute monday month morning night noon november october past present saturday september soon spring summer sunday today tomorrow tonight tuesday wednesday week weekend winter year yesterday`,
    Places: `airport apartment bank beach classroom clinic farm garden home hospital hotel house hut market office palace playground postbox shop street temple town village zoo`,
    Technology: `camera computer keyboard laptop mobile mouse phone radio remote screen speaker tablet television tv video`,
    'Indian Food': `aloo appam atta bajra bhaji bhatura bhindi chana chapati dal dhokla ghee halwa jalebi jeera kulfi korma masala matar misal mirchi pakora peda raita sev sooji thali tikka turmeric pav sattu parotta`,
    'Indian Family & Culture': `amma appa bhai bua chacha chachi didi eid puja pooja aarti prasad rakhi onam pongal navratri baisakhi dhol tabla sitar veena raga bhajan mantra dandiya`,
    'Daily Things': `dabba duster flask lunch lunchbox mop socket switch torch wire cable kettle cooker mixer stool bench atlas globe puzzle number letter alphabet spelling marble marbles skipping music song drum dholak flute gilli danda`,
    'Plants & Animals': `banyan neem peepal tulsi lotus jasmine hibiscus marigold koel myna bulbul langur cobra python jackal hyena bison boar otter crane egret dove swan`,
    'More Actions': `agree answer arrive borrow cross fetch forget forgive invite march measure mend obey pack peel promise recycle reply rest return search shout sneeze splash stack stitch sweep swing taste unpack whisper whistle wonder worry`,
    'People & Places': `baker bakery barber cobbler doctor farmer guard nurse police tailor vendor worker dentist pilot postman porter salon mosque church cinema`,
    'Describing Words': `asleep alone basic bumpy cheerful dusty empty full greedy hungry itchy jolly neat playful sleepy smooth sticky thirsty upset silly yummy`,
    Numbers: `zero one two three four five six seven eight nine ten`,
    'Everyday Basics': `water elephant giraffe bear deer shark dolphin donkey kitten puppy lamb calf pig hen goose duck parrot sparrow pigeon rabbit squirrel monkey fox wolf snake lizard turtle tortoise camel zebra buffalo goat sheep cow horse pony fish whale octopus starfish shell crab shrimp ant bee butterfly mosquito spider ladybug caterpillar worm grasshopper`,
    'Everyday Objects': `bottle glass plate spoon fork cup mug jug soap towel tissue bucket basket box toy doll teddy kite bat ball drum flute bell key coin rupee wallet purse purse chain lock phone radio camera photo video cable charger plug torch umbrella raincoat cap hat scarf belt shirt shorts skirt shoes socks sandal slipper bag lunchbox tiffin water bottle`,
    'Everyday Actions': `drink sleep wake wash bathe brush chew taste smell listen talk speak read write draw colour paint dance sing laugh smile cry think learn teach share care help play rest relax walk run skip kick throw catch ride drive cook bake sweep mop fold tidy pack unpack open close carry fetch bring take give send call text`,
    'People & Feelings': `boy girl child baby kid friend classmate neighbour uncle aunt mother father sister brother parent cousin doctor nurse farmer driver tailor barber baker singer dancer player artist helper king queen hero guest team crowd`,
    'More Familiar Places': `street road lane house flat room shop mall store school yard field garden farm hill river pond lake beach village city town station airport playground classroom kitchen bedroom bathroom rooftop balcony`
  };

  const groupHints = {
    Animals: 'An animal is a living creature. Think of a pet, farm animal, bird or wild animal.',
    Food: 'Think of something we eat or drink at home, at school or at a celebration.',
    School: 'Think of something used in a classroom or for learning.',
    Home: 'Think of something you may see or use at home.',
    Family: 'Think of a family member or someone who cares for you.',
    Nature: 'Think of something in the sky, garden, water or outdoors.',
    Travel: 'Think of a vehicle, a road or something used when travelling.',
    Sports: 'Think of a game, sport or activity you can play.',
    India: 'Think of a familiar Indian food, festival, object, game or tradition.',
    Actions: 'This is an action word. Think of something you can do.',
    Describing: 'This word tells us what a person, place or thing is like.',
    Body: 'This is a part of the human body.',
    Clothes: 'Think of something a person can wear.',
    Colours: 'This word names a colour.',
    Time: 'This word tells us about a day, date, season or time.',
    Places: 'This is a place people may visit or spend time.',
    Technology: 'This is an electronic device or something used with one.',
    'Indian Food': 'Think of a familiar food, snack, spice or meal enjoyed in India.',
    'Indian Family & Culture': 'Think of a family word, festival, greeting, music or tradition you may know.',
    'Daily Things': 'Think of an object you may use at home, at school or while playing.',
    'Plants & Animals': 'Think of a plant, tree, bird or animal you may see around you.',
    'More Actions': 'This is something a person can do.',
    'People & Places': 'Think of a person who helps us or a place we may visit.',
    'Describing Words': 'This word describes how something looks, feels or seems.',
    Numbers: 'This word names a number.'
  };

  const specialHints = {
    ant: 'A tiny insect that can carry crumbs.', bee: 'A flying insect that makes honey.', bird: 'An animal with wings and feathers.',
    cat: 'A pet that says meow.', cow: 'A farm animal that gives us milk.', dog: 'A pet that barks.', duck: 'A bird that can swim.',
    fish: 'An animal that lives in water.', frog: 'A green animal that can hop.', hen: 'A farm bird that lays eggs.', lion: 'A big wild cat.',
    rabbit: 'A furry animal with long ears.', tiger: 'A big striped wild cat.', puppy: 'A baby dog.', kitten: 'A baby cat.',
    apple: 'A fruit that can be red or green.', banana: 'A long yellow fruit.', dosa: 'A thin, crispy South Indian food.',
    idli: 'A soft, round South Indian breakfast food.', mango: 'A sweet summer fruit loved in India.', milk: 'A white drink.',
    roti: 'A round flatbread eaten with dal or curry.', chai: 'A warm tea drink many families enjoy.', poha: 'A flattened-rice breakfast dish.',
    lassi: 'A cool drink made with curd.', paneer: 'A soft cheese used in many Indian dishes.', sambar: 'A lentil and vegetable dish often eaten with idli or dosa.',
    upma: 'A warm savoury breakfast made with rava.', puri: 'A round bread that puffs up when fried.', biryani: 'A spiced rice dish.',
    bag: 'You carry books in this.', book: 'You turn its pages to read a story.', chalk: 'A teacher can write on a board with this.',
    crayon: 'You use this to colour a picture.', eraser: 'You use this to rub out pencil marks.', pencil: 'You use this to write or draw.',
    school: 'A place where children learn.', teacher: 'A person who helps children learn.', chair: 'You sit on this.',
    clock: 'It tells us the time.', door: 'You open this to enter a room.', fan: 'It moves air and helps us feel cool.',
    spoon: 'You can eat dal or soup with this.', sun: 'It shines in the daytime.', moon: 'We often see this in the night sky.',
    rain: 'Water drops that fall from clouds.', tree: 'A tall plant with a trunk and branches.', flower: 'A colourful part of a plant.',
    bus: 'A large vehicle that carries many people.', auto: 'A three-wheeled vehicle common in Indian towns and cities.',
    train: 'It runs on tracks and carries people.', kite: 'You fly this in the sky with a string.', ball: 'You can throw, kick or bounce this.',
    cricket: 'A bat-and-ball game loved by many people in India.', diya: 'A small lamp often lit during celebrations.',
    diwali: 'A festival of lights.', holi: 'A festival celebrated with colours.', rangoli: 'A colourful design made near a doorway.',
    yoga: 'Gentle poses and breathing to help the body and mind.', happy: 'The feeling you have when you are glad.',
    kind: 'Being caring and helpful to others.', jump: 'To push yourself up off the ground.', trace: 'To follow a line or path carefully.',
    schoolbag: 'A bag used to carry books to school.', pencil: 'A tool used for writing and drawing.',
    market: 'A place where people buy and sell things.', bazaar: 'An Indian market with shops and stalls.',
    peacock: 'A large, colourful bird and the national bird of India.', squirrel: 'A small animal that climbs trees and has a bushy tail.',
    camel: 'A desert animal with a hump.', buffalo: 'A large farm animal that gives milk.',
    football: 'A game in which players kick a ball into a goal.', kabaddi: 'A team game played by tagging players.',
    carrom: 'A board game played by flicking small discs.', chess: 'A board game played with kings, queens and other pieces.',
    temple: 'A place where many people go to pray.', namaste: 'A friendly Indian greeting.',
    diya: 'A small lamp often lit during celebrations.', bindi: 'A small decorative dot worn on the forehead.',
    teeth: 'The hard white parts we use to bite and chew food.', nose: 'The part of the face used for smelling.',
    heart: 'The part inside your chest that pumps blood.', hand: 'You use this to hold things and wave hello.',
    computer: 'An electronic machine used to learn, work or play.', camera: 'A device used to take photos.',
    aloo: 'The Hindi word many families use for potato.', atta: 'Flour used to make chapati or roti.', bhindi: 'A green vegetable also called okra.', chana: 'A type of chickpea used in many dishes.', chapati: 'A soft, round flatbread made from wheat flour.', dal: 'A dish made from lentils.', dhokla: 'A soft, fluffy Gujarati snack.', ghee: 'A kind of clarified butter used in cooking.', halwa: 'A sweet dish made in many Indian homes.', jalebi: 'A bright, sweet, spiral-shaped treat.', jeera: 'The Hindi name for cumin seeds.', kulfi: 'A frozen Indian dessert, like ice cream.', masala: 'A mix of spices used to add flavour.', matar: 'The Hindi word for peas.', mirchi: 'The Hindi word for chilli.', pakora: 'A snack made by frying vegetables in batter.', raita: 'A cool side dish made with curd.', sev: 'Thin, crunchy strands often made from gram flour.', sooji: 'A grain used to make upma and halwa.', thali: 'A meal served with different dishes on a plate.', tikka: 'Small pieces of food cooked with spices.', turmeric: 'A yellow spice also called haldi.', pav: 'A soft bread roll often eaten with bhaji.', appam: 'A soft, bowl-shaped South Indian pancake.', pongal: 'A rice and lentil dish and also a harvest festival.', onam: 'A harvest festival celebrated in Kerala.', rakhi: 'A thread tied during Raksha Bandhan.', puja: 'A word for a prayer or worship ritual.', pooja: 'Another spelling of puja.', aarti: 'A prayer ritual with a small flame.', prasad: 'Food shared after a prayer.', neem: 'A common Indian tree with bitter leaves.', peepal: 'A large tree with heart-shaped leaves.', tulsi: 'A sacred plant often grown at home.', lotus: 'A flower that grows in water.', jasmine: 'A small, sweet-smelling flower.', koel: 'A bird known for its sweet call.', myna: 'A common bird seen in many Indian towns.', banyan: 'A large tree with hanging roots.', cobra: 'A snake that can spread a hood.', python: 'A large snake that does not have venom.', number: 'A word or symbol used for counting.', alphabet: 'All the letters used in a language.', puzzle: 'A game that makes you think and solve clues.', lunchbox: 'A box used to carry food to school.', flask: 'A bottle that helps keep a drink hot or cold.', duster: 'A cloth or tool used to clean a board.', torch: 'A small hand-held light.', switch: 'You press this to turn something on or off.', socket: 'A place where a plug can be connected.', kettle: 'A pot used to heat water.', cooker: 'A pot used to cook food quickly.', mixer: 'A kitchen machine that mixes or grinds food.', bench: 'A long seat for more than one person.', globe: 'A round model of the Earth.', atlas: 'A book of maps.', dabba: 'A common word for a small box or container.', tiffin: 'A small meal or lunch carried to school.', amma: 'A word children use for mother in some Indian languages.', appa: 'A word children use for father in some Indian languages.', bhai: 'A word for brother.', didi: 'A word for an older sister.', chacha: 'A word for your fathers younger brother.', chachi: 'A word for a chacha wife.', bua: 'A word for your fathers sister.', maasi: 'A word for your mothers sister.', dhol: 'A large drum played at celebrations.', tabla: 'A pair of small drums used in Indian music.', sitar: 'A string instrument used in Indian music.', veena: 'A traditional Indian string instrument.', bhajan: 'A song of prayer.', dandiya: 'A dance often played during Navratri.', zero: 'The number that means none.', one: 'The number after zero.', two: 'The number after one.', three: 'The number after two.', four: 'The number after three.', five: 'The number after four.', six: 'The number after five.', seven: 'The number after six.', eight: 'The number after seven.', nine: 'The number before ten.', ten: 'The number after nine.'
  };

  const items = [];
  const seen = new Set();
  for (const [category, text] of Object.entries(groups)) {
    for (const word of text.toLowerCase().split(/\s+/).filter(Boolean)) {
      if (!/^[a-z]{3,8}$/.test(word) || seen.has(word)) continue;
      seen.add(word);
      items.push({ word, category, hint: specialHints[word] || groupHints[category] });
    }
  }

  items.sort((a, b) => a.word.localeCompare(b.word));

  if (typeof module !== 'undefined' && module.exports) module.exports = items;
  root.WORD_HUNT_WORDS = items;
})(typeof window !== 'undefined' ? window : globalThis);
