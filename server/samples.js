// Fictional sample listings around Dallas–Fort Worth so the site can be tried end to end. Every one is marked
// "Sample" on the site. Turn them off with SEED_DEMO=false. refreshSamples() keeps their dates current:
// harvest dates stay recent, stock is topped up, events roll forward week by week and group orders reopen.
const { db, setPlace, markSamples } = require('./db');
const { hashPassword } = require('./auth');

// [email, owner, [name, kind, description, town, lat, lng, phone, pickup, pickupNote, delivery, radius, feeCents, payNote, snap, wholesale, hours],
//  items [name, category, unit, cents, qty, note], experiences [type, title, about, cents, per, duration, max, schedule, minAge, bring],
//  events [title, about, inDays, start, end, cents, capacity], csa [name, about, cents, per, season, pickup, spots], groups {min, pct, over, radius}, posts [text, daysAgo]]
const S = [
  ['cottonwood@demo.farm', 'Jess Harlan', ['Cottonwood Bend Stables', 'ranch', 'Family horse barn on 60 acres of creek bottom. Trail rides, lessons and pony rides, plus eggs and honey from the barn fridge.', 'Aubrey', 33.3044, -96.9866, '940-555-0118', 1, 'Barn fridge by the tack room. Honor box.', 0, 0, 0, 'Cash or Venmo at the barn.', 0, 0, 'Tue to Sun, 8am to 6pm'],
    [['Farm eggs', 'eggs', 'dozen', 600, 24, 'From our free-range flock.'], ['Creek bottom honey', 'honey', 'jar', 1200, 18, 'Raw, 1 lb.'], ['Coastal hay', 'other', 'bale', 1400, 60, 'Small square bales.']],
    [['horse', 'Guided creek trail ride', 'A 90-minute walk-and-trot ride along Clear Creek on calm quarter horses. Helmets provided.', 5500, 'person', '90 minutes', 6, 'Daily at 9am and 3pm', 10, 'Long pants and boots or closed-toe shoes'],
     ['horse', 'Pony rides for little ones', 'Led pony rides around the arena, then brushing and treats.', 1500, 'person', '20 minutes', 8, 'Saturdays and Sundays, 10am to 1pm', 2, ''],
     ['learn', 'Beginner riding lesson', 'One-on-one lesson in the covered arena: mounting, steering, walk and trot.', 6000, 'hour', '1 hour', 1, 'Weekdays after 4pm, weekends', 7, 'Boots with a heel']],
    [['Moonlight trail ride', 'An evening ride under the full moon, with s\'mores at the fire pit after.', 6, '18:30', '20:30', 6500, 12], ['Kids horse camp day', 'Grooming, riding basics, barn chores and crafts. Lunch included.', 13, '09:00', '15:00', 7500, 16]],
    [], null, [['New foal in the barn this week. Come say hello on your next ride.', 2]]],
  ['ponypasture@demo.farm', 'Rosa Delgado', ['Lone Star Pony & Pasture', 'ranch', 'Small ranch raising grass-fed beef and pastured pork, with ponies the kids can ride.', 'Pilot Point', 33.3965, -96.9607, '940-555-0145', 1, 'Freezer on the porch. Text before you come.', 1, 20, 800, 'Venmo, Zelle or cash.', 0, 1, 'Thu to Sat, 10am to 5pm'],
    [['Grass-fed ground beef', 'meat', 'lb', 899, 80, 'Dry-aged 14 days.'], ['Ribeye steak', 'meat', 'lb', 2400, 20, ''], ['Pastured pork sausage', 'meat', 'lb', 950, 40, 'Breakfast and Italian.'], ['Beef bundle (20 lb)', 'meat', 'box', 17500, 6, 'Steaks, roasts and ground beef.']],
    [['horse', 'Ride a pony around the ranch', 'Kids ride our gentle ponies while a wrangler leads. Parents walk alongside.', 2000, 'person', '30 minutes', 6, 'Saturdays 10am to noon', 3, ''],
     ['day', 'Ranch hand for a day', 'Move cattle, feed the pigs, fix fence and eat a ranch lunch.', 8500, 'person', '9am to 3pm', 4, 'Fridays', 12, 'Work gloves and boots']],
    [['Ranch open house and chili cook-off', 'Tour the pastures, meet the animals and taste chili made with our beef.', 9, '11:00', '15:00', 0, 150]],
    [['Monthly meat share', 'Ten pounds of beef and pork every month.', 9500, 'month', 'Year round', 'First Saturday at the ranch, or delivery within 20 miles', 25]],
    { min: 20000, pct: 10, over: 40000, radius: 30 }, [['Fresh beef cuts back in stock after this week\'s processing.', 3]]],
  ['redoak@demo.farm', 'Wade Mercer', ['Red Oak Hollow Ranch', 'ranch', 'Working cattle ranch west of Fort Worth offering trail rides and a real cattle drive experience.', 'Weatherford', 32.7593, -97.7973, '817-555-0162', 1, 'Ranch store at the main gate.', 0, 0, 0, 'Card or cash at the ranch store.', 0, 0, 'Wed to Sun, 9am to 5pm'],
    [['Beef jerky', 'meat', 'bag', 1000, 50, 'Peppered and original.'], ['Brisket', 'meat', 'lb', 1100, 25, 'Whole packer, untrimmed.'], ['Pecan pralines', 'bakery', 'box', 1200, 20, '']],
    [['horse', 'Hill country trail ride', 'Two hours over rolling pasture and cedar hills. Some riding experience helps.', 8000, 'person', '2 hours', 8, 'Wed to Sun, 9am and 2pm', 12, 'Jeans and boots'],
     ['day', 'Cattle drive experience', 'Help our cowboys move the herd to fresh pasture on horseback.', 15000, 'person', 'Half day', 6, 'Saturdays, 8am', 14, 'Jeans, boots and a hat']],
    [['Ranch rodeo and barn dance', 'Local ranch teams compete, then live country music in the barn.', 11, '16:00', '22:00', 1500, 300]],
    [], null, []],
  ['trinity@demo.farm', 'Keisha Moore', ['Trinity Bottom Farm', 'farm', 'Five-acre vegetable farm south of Dallas growing for neighborhood families. SNAP doubled at our stand.', 'Lancaster', 32.5921, -96.7561, '972-555-0181', 1, 'Farm stand Saturdays 8am to 1pm.', 1, 12, 500, 'Cash, card, or SNAP/EBT at the stand.', 1, 0, 'Saturdays 8am to 1pm'],
    [['Collard greens', 'vegetables', 'bunch', 300, 40, ''], ['Mustard greens', 'vegetables', 'bunch', 300, 30, ''], ['Sweet potatoes', 'vegetables', 'lb', 200, 150, ''], ['Turnips with greens', 'vegetables', 'bunch', 350, 30, ''], ['Okra (last of the season)', 'vegetables', 'lb', 400, 10, '']],
    [['learn', 'Grow your own greens workshop', 'Learn to start, plant and harvest fall greens. Take home a flat of seedlings.', 2500, 'person', '2 hours', 15, 'Second Saturday each month', 10, '']],
    [['Fall greens planting day', 'Volunteer day: plant garlic and greens, then share a potluck.', 4, '09:00', '12:00', 0, 40]],
    [['Family veggie box', 'A weekly box of 8 to 10 vegetables.', 2800, 'week', 'Year round', 'Saturdays at the farm stand, or delivery', 40]],
    { min: 12000, pct: 10, over: 25000, radius: 20 }, [['Collards and mustards are loving this cool weather.', 1]]],
  ['cedarcreek@demo.farm', 'Hannah Pruitt', ['Cedar Creek Goat Dairy', 'barn', 'Goat dairy barn making fresh chèvre, feta and goat-milk soap. Visitors welcome at milking time.', 'Kaufman', 32.5893, -96.3095, '972-555-0129', 1, 'Barn shop. Ring the bell.', 0, 0, 0, 'Cash or card in the barn shop.', 0, 0, 'Fri to Sun, 10am to 4pm'],
    [['Fresh chèvre', 'dairy', '8 oz', 900, 30, 'Plain, herb or honey.'], ['Goat feta', 'dairy', '8 oz', 1000, 20, ''], ['Raw goat milk (pet use)', 'dairy', 'half gallon', 1200, 12, ''], ['Goat milk soap', 'crafts', 'bar', 700, 60, 'Oatmeal, lavender and unscented.']],
    [['tour', 'Barn tour at milking time', 'Watch the morning milking, bottle-feed the kids and taste cheese.', 1800, 'person', '1 hour', 15, 'Fri to Sun, 10am', 0, ''],
     ['learn', 'Cheesemaking class', 'Make chèvre and ricotta from our milk and take it home.', 6500, 'person', '3 hours', 10, 'Saturdays, 1pm', 14, '']],
    [['Baby goat cuddle afternoon', 'Spend an afternoon with this fall\'s kids. Hot cider included.', 7, '13:00', '16:00', 1500, 40]],
    [], null, [['Six new kids born this week. Barn tours are extra cute right now.', 2]]],
  ['peachhollow@demo.farm', 'Gary Lindqvist', ['Peach Hollow Orchard', 'orchard', 'Peach and pecan orchard. Pick your own pecans in fall, peaches in summer, preserves year round.', 'Midlothian', 32.4824, -96.9945, '972-555-0137', 1, 'Orchard store by the packing shed.', 0, 0, 0, 'Card or cash at the orchard store.', 0, 1, 'Thu to Sun, 9am to 5pm'],
    [['Pecans in shell', 'nuts', 'lb', 600, 200, 'This year\'s crop.'], ['Shelled pecan halves', 'nuts', 'lb', 1500, 50, ''], ['Peach preserves', 'preserves', 'jar', 900, 40, 'Made from our July peaches.'], ['Peach butter', 'preserves', 'jar', 900, 30, '']],
    [['pick', 'Pick your own pecans', 'Gather pecans under the trees. Buckets and pickers provided.', 300, 'person', '1 to 2 hours', 40, 'Weekends through December', 0, ''],
     ['tour', 'Orchard wagon tour', 'A tractor-pulled wagon through the orchard with stories of 70 years of farming.', 800, 'person', '45 minutes', 30, 'Saturdays and Sundays, 11am and 2pm', 0, '']],
    [['Pecan harvest festival', 'Pecan pie contest, wagon rides, live music and pick your own.', 8, '10:00', '17:00', 500, 400]],
    [], null, []],
  ['lakesidegreens@demo.farm', 'Omar Haddad', ['Rockwall Lakeside Microgreens', 'garden', 'Indoor microgreens and herbs grown year round, delivered fresh across Rockwall County.', 'Rockwall', 32.9312, -96.4597, '469-555-0196', 1, 'Pickup Tue and Fri, 4 to 7pm.', 1, 15, 300, 'Venmo or card when ordering.', 0, 1, 'Tue and Fri pickups'],
    [['Sunflower microgreens', 'vegetables', 'clamshell', 500, 40, ''], ['Pea shoots', 'vegetables', 'clamshell', 500, 35, ''], ['Spicy salad mix', 'vegetables', 'bag', 650, 25, ''], ['Genovese basil', 'herbs', 'bunch', 350, 20, '']],
    [], [], [], { min: 8000, pct: 15, over: 20000, radius: 20 }, [['Pea shoots are back. Order by Thursday night for Friday.', 1]]],
  ['prairiehoney@demo.farm', 'Ben Okafor', ['Denton Prairie Honey Co.', 'farm', 'Beekeepers with 80 hives across Denton County. Raw honey, comb honey and beeswax candles.', 'Denton', 33.2148, -97.1331, '940-555-0153', 1, 'Honey house open Saturdays.', 1, 10, 400, 'Card or cash.', 0, 1, 'Saturdays 9am to 2pm'],
    [['Raw wildflower honey', 'honey', '1 lb jar', 1200, 60, ''], ['Comb honey', 'honey', 'box', 1500, 20, ''], ['Beeswax candles', 'crafts', 'pair', 1400, 30, ''], ['Hot honey', 'honey', 'bottle', 1100, 25, '']],
    [['learn', 'Beekeeping basics', 'Suit up and open a hive with us. Learn what it takes to start your own.', 4500, 'person', '2 hours', 8, 'Saturdays, 10am (weather permitting)', 12, 'Long sleeves and closed-toe shoes']],
    [['Honey harvest open house', 'Watch us extract honey, taste five varieties and tour the bee yard.', 5, '10:00', '14:00', 0, 80]],
    [], null, []],
  ['argyletrees@demo.farm', 'Claire Whitley', ['Argyle Christmas Tree & Pumpkin Farm', 'farm', 'Choose-and-cut Christmas trees, fresh wreaths and a hayride through the pines.', 'Argyle', 33.1215, -97.1836, '940-555-0170', 1, 'Tree lot by the big red barn.', 0, 0, 0, 'Card or cash at the barn.', 0, 0, 'Daily 9am to dusk, Nov 20 to Dec 23'],
    [['Fresh wreath (24 in)', 'crafts', 'each', 4500, 40, 'Fraser fir with a handmade bow.'], ['Pre-cut Fraser fir (6 to 7 ft)', 'plants', 'each', 9500, 60, ''], ['Kettle corn', 'bakery', 'bag', 600, 50, '']],
    [['pick', 'Choose and cut your own Christmas tree', 'Saw provided. We shake, net and load it for you.', 7500, 'group', '1 hour', 30, 'Daily until Dec 23', 0, 'Gloves'],
     ['tour', 'Hayride through the pines', 'A 20-minute hayride with hot cocoa at the end.', 600, 'person', '20 minutes', 25, 'Weekends, every half hour', 0, '']],
    [['Santa at the tree farm', 'Photos with Santa, cocoa and carols by the fire.', 7, '11:00', '16:00', 0, 300], ['Wreath-making workshop', 'Make your own 20-inch wreath with greenery from the farm.', 10, '18:00', '20:00', 5500, 20]],
    [], null, [['Trees are tagged and ready. Come early on weekends for the best pick.', 1]]],
  ['heritage@demo.farm', 'Samuel Brooks', ['Sherman Heritage Farm', 'farm', 'Heritage-breed pigs, laying hens and a big garden on a 1920s homestead.', 'Sherman', 33.6357, -96.6089, '903-555-0142', 1, 'Farm store on the back porch.', 1, 25, 600, 'Cash, check or Venmo.', 1, 0, 'Fri and Sat, 9am to 5pm'],
    [['Pastured eggs', 'eggs', 'dozen', 600, 40, ''], ['Heritage pork chops', 'meat', 'lb', 1200, 30, 'Berkshire and Red Wattle.'], ['Smoked bacon', 'meat', 'lb', 1300, 30, ''], ['Whole chicken', 'poultry', 'each', 2200, 15, '']],
    [['day', 'Family farm day', 'Collect eggs, feed the pigs, pick in the garden and have lunch on the porch.', 3500, 'person', '10am to 2pm', 12, 'Saturdays', 0, '']],
    [['Homestead skills: canning class', 'Learn safe water-bath canning and take home three jars.', 12, '13:00', '16:00', 4000, 12]],
    [['Meat and eggs share', 'Two dozen eggs plus 5 lb of pork or chicken each month.', 7500, 'month', 'Year round', 'Farm pickup or delivery in Grayson County', 20]],
    { min: 15000, pct: 10, over: 30000, radius: 30 }, []],
  ['flowerfields@demo.farm', 'Mei Lin', ['Wylie Flower Fields', 'garden', 'Cut-flower farm growing zinnias, dahlias, mums and winter greenery. Pick your own on weekends.', 'Wylie', 33.0151, -96.5389, '972-555-0174', 1, 'Flower cart at the gate.', 1, 10, 500, 'Venmo or card.', 0, 1, 'Sat and Sun, 9am to 3pm'],
    [['Market bouquet', 'flowers', 'bunch', 2000, 25, ''], ['Potted mums', 'plants', 'pot', 1200, 30, ''], ['Dried flower wreath', 'crafts', 'each', 4000, 10, '']],
    [['pick', 'Pick your own flowers', 'Fill a mason jar with whatever is blooming.', 2500, 'person', '1 hour', 20, 'Saturdays and Sundays', 0, 'Clippers if you have them']],
    [['Holiday wreath workshop', 'Build a wreath from dried flowers and fresh greenery.', 9, '14:00', '16:00', 6000, 16]],
    [['Weekly bouquet subscription', 'A fresh bouquet every week.', 2200, 'week', 'March to December', 'Saturday pickup or delivery in Wylie', 30]],
    null, [['Last mums of the year are on the cart.', 2]]],
  ['forneystand@demo.farm', 'Linda Carter', ['Forney Family Farmstand', 'farmstand', 'Roadside stand with farm eggs, pecans, sweet potatoes and homemade pies.', 'Forney', 32.7482, -96.4719, '972-555-0102', 1, 'Stand on the highway frontage road.', 0, 0, 0, 'Cash or card at the stand.', 1, 0, 'Daily 8am to 6pm'],
    [['Pecan pie', 'bakery', 'each', 1800, 15, ''], ['Sweet potato pie', 'bakery', 'each', 1500, 15, ''], ['Farm eggs', 'eggs', 'dozen', 550, 30, ''], ['Sweet potatoes', 'vegetables', 'lb', 175, 100, '']],
    [], [], [], null, []],
  ['littleelmmarket@demo.farm', 'Market Board', ['Little Elm Lakeside Farmers Market', 'market', 'Twenty-five growers, bakers and makers by the lake every Saturday morning.', 'Little Elm', 33.1626, -96.9375, '214-555-0188', 0, '', 0, 0, 0, 'Each vendor takes their own payment.', 1, 0, 'Saturdays 8am to noon'],
    [], [], [['Saturday farmers market', 'Produce, eggs, meat, bread, honey, flowers and kettle corn.', 0, '08:00', '12:00', 0, 0], ['Holiday market by the lake', 'Extended market with local gifts, carolers and hot cider.', 14, '09:00', '14:00', 0, 0]], [], null, []],
  ['planomarket@demo.farm', 'Market Team', ['Plano Sunday Growers Market', 'market', 'A producer-only market: everything is grown or made by the person selling it.', 'Plano', 33.0198, -96.6989, '972-555-0167', 0, '', 0, 0, 0, 'Each vendor takes their own payment.', 1, 0, 'Sundays 10am to 2pm'],
    [], [], [['Sunday growers market', 'Producer-only market with 30 local vendors.', 1, '10:00', '14:00', 0, 0]], [], null, []],
  ['westsideurban@demo.farm', 'Diego Ramos', ['Westside Urban Farm', 'garden', 'Half-acre urban farm and teaching garden in Fort Worth.', 'Fort Worth', 32.7355, -97.4071, '817-555-0115', 1, 'Garden gate pickup, Wed and Sat.', 1, 8, 400, 'Card, cash or SNAP/EBT.', 1, 0, 'Wed and Sat, 9am to 1pm'],
    [['Salad greens', 'vegetables', 'bag', 600, 30, ''], ['Rainbow chard', 'vegetables', 'bunch', 350, 25, ''], ['Jalapeños', 'vegetables', 'pint', 300, 20, ''], ['Cilantro', 'herbs', 'bunch', 200, 30, '']],
    [['learn', 'Urban gardening 101', 'Raised beds, soil, compost and what grows in North Texas each season.', 2000, 'person', '2 hours', 20, 'First Saturday each month', 0, '']],
    [['Compost and soil workshop', 'Build a compost pile and take home a bag of finished compost.', 3, '10:00', '11:30', 0, 25]],
    [['Half veggie share', 'A smaller weekly box for one or two people.', 1800, 'week', 'Year round', 'Wednesday or Saturday at the garden', 25]],
    { min: 10000, pct: 10, over: 20000, radius: 15 }, []],
  ['cedarsurban@demo.farm', 'Tasha Greene', ['Cedars Community Farm Co-op', 'garden', 'Member-run farm growing for South Dallas, with a pay-what-you-can produce table.', 'Dallas', 32.7731, -96.7902, '214-555-0104', 1, 'Produce table Thursdays 3 to 6pm.', 0, 0, 0, 'Pay what you can. SNAP/EBT welcome.', 1, 0, 'Thursdays 3 to 6pm'],
    [['Kale', 'vegetables', 'bunch', 250, 30, ''], ['Radishes', 'vegetables', 'bunch', 200, 25, ''], ['Green onions', 'vegetables', 'bunch', 150, 30, '']],
    [['day', 'Volunteer farm morning', 'Help plant and harvest, then take home produce.', 0, 'person', '3 hours', 25, 'Saturdays, 9am', 8, 'Water and sunscreen']],
    [['Harvest potluck', 'Bring a dish and share a meal in the garden.', 6, '17:00', '19:30', 0, 80]],
    [], null, []],
  ['bluebird@demo.farm', 'Allison Grant', ['Bluebird Meadows Riding Center', 'ranch', 'Riding school and boarding barn with lesson horses for every level.', 'Prosper', 33.2428, -96.8802, '469-555-0131', 1, 'Front office by the arena.', 0, 0, 0, 'Card at the front office.', 0, 0, 'Daily 7am to 8pm'],
    [['Horse treats', 'other', 'bag', 800, 40, 'Oat and apple, baked here.']],
    [['horse', 'Western riding lesson', 'Group lesson in the indoor arena, matched to your level.', 6500, 'person', '1 hour', 4, 'Daily, 9am to 6pm', 6, 'Boots with a heel, long pants'],
     ['horse', 'Sunset trail ride', 'An easy ride around the property as the sun goes down.', 7000, 'person', '75 minutes', 6, 'Fri and Sat evenings', 10, ''],
     ['tour', 'Barn tour and grooming', 'Meet the lesson horses, learn to groom and saddle up.', 2500, 'person', '45 minutes', 8, 'Weekends, 11am', 4, '']],
    [['Holiday pony parade', 'Decorated ponies, cocoa and photos with the horses.', 13, '14:00', '16:00', 0, 200], ['Open barn day', 'Free mini lessons and tours for families.', 3, '10:00', '13:00', 0, 120]],
    [], null, [['Lesson spots open for December. Book early for the holidays.', 4]]],
  ['longhorn@demo.farm', 'Earl Whitaker', ['Gunter Longhorn Ranch', 'ranch', 'Texas Longhorn cattle on 300 acres. Grass-fed beef, ranch tours and horseback cattle checks.', 'Gunter', 33.4476, -96.7472, '903-555-0186', 1, 'Ranch store at the cattle guard.', 1, 30, 1000, 'Cash or card.', 0, 1, 'Sat 9am to 3pm'],
    [['Longhorn ground beef', 'meat', 'lb', 950, 100, 'Lean, grass-fed.'], ['Longhorn sirloin', 'meat', 'lb', 1800, 25, ''], ['Beef bone broth', 'meat', 'quart', 1200, 20, '']],
    [['tour', 'Meet the longhorns', 'Hay ride out to the herd, with stories of Texas cattle history.', 2000, 'person', '1 hour', 20, 'Saturdays 10am and 1pm', 0, ''],
     ['horse', 'Horseback cattle check', 'Ride out with the foreman to check the herd and fences.', 12000, 'person', '3 hours', 4, 'Sundays, 8am', 14, 'Riding experience required']],
    [['Longhorn ranch BBQ', 'Smoked brisket from our beef, live music and herd tours.', 16, '12:00', '18:00', 2500, 200]],
    [['Quarter beef share', 'About 100 lb of mixed cuts, once or twice a year.', 120000, 'season', 'Spring and fall', 'Ranch pickup', 10]],
    { min: 25000, pct: 8, over: 50000, radius: 40 }, []],
];

function seedSamples() {
  const has = db.prepare('SELECT 1 FROM users WHERE email = ?');
  const todo = S.filter((r) => !has.get(r[0]));
  if (!todo.length) return 0;
  const pw = hashPassword('farmdemo123');
  const addUser = db.prepare("INSERT INTO users (email, name, role, salt, password_hash) VALUES (?,?,'farmer',?,?)");
  const addFarm = db.prepare(`INSERT INTO farms (owner_id,name,kind,description,address,city,lat,lng,phone,pickup_enabled,pickup_instructions,delivery_enabled,
    delivery_radius_miles,delivery_fee_cents,payment_note,accepts_snap,wholesale,hours,source) VALUES (?,?,?,?,'',?,?,?,?,?,?,?,?,?,?,?,?,?,'sample')`);
  const addItem = db.prepare("INSERT INTO listings (farm_id,name,category,unit,price_cents,qty_available,description,harvest_date) VALUES (?,?,?,?,?,?,?,date('now'))");
  const addExp = db.prepare('INSERT INTO experiences (farm_id,type,title,about,price_cents,per,duration,max_people,schedule,min_age,bring) VALUES (?,?,?,?,?,?,?,?,?,?,?)');
  const addEvent = db.prepare("INSERT INTO events (farm_id,title,about,date,start_time,end_time,location,price_cents,capacity) VALUES (?,?,?,date('now', ?),?,?,?,?,?)");
  const addShare = db.prepare('INSERT INTO csa_shares (farm_id,name,about,price_cents,per,season,pickup,spots) VALUES (?,?,?,?,?,?,?,?)');
  const addPost = db.prepare("INSERT INTO posts (farm_id, body, media, created_at) VALUES (?, ?, '[]', datetime('now', ?))");
  const setGroups = db.prepare('UPDATE farms SET group_orders = 1, group_min_cents = ?, group_discount_pct = ?, group_discount_over_cents = ?, group_radius_miles = ? WHERE id = ?');
  const ids = [];
  db.exec('BEGIN');
  try {
    for (const [email, owner, f, items, exps, events, csa, groups, posts] of todo) {
      const uid = addUser.run(email, owner, pw.salt, pw.hash).lastInsertRowid;
      const [name, kind, desc, town, lat, lng, phone, pickup, pnote, delivery, radius, fee, pay, snap, whole, hours] = f;
      const id = Number(addFarm.run(uid, name, kind, desc, town, lat, lng, phone, pickup, pnote, delivery, radius, fee, pay, snap, whole, hours).lastInsertRowid);
      ids.push(id);
      for (const it of items) addItem.run(id, ...it);
      for (const e of exps) addExp.run(id, ...e);
      for (const [t, about, days, st, en, cents, cap] of events) addEvent.run(id, t, about, `+${days} day`, st, en, name, cents, cap);
      for (const c of csa) addShare.run(id, ...c);
      if (groups) setGroups.run(groups.min, groups.pct, groups.over, groups.radius, id);
      for (const [text, ago] of posts) addPost.run(id, text, `-${ago} day`);
    }
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  for (const id of ids) setPlace(id);
  markSamples();
  return ids.length;
}

// Made-up neighbors who join sample group orders, so a sample group shows progress toward its minimum.
const NEIGHBORS = [['neighbor1@demo.farm', 'Priya S.'], ['neighbor2@demo.farm', 'Marcus T.'], ['neighbor3@demo.farm', 'Elena R.'], ['neighbor4@demo.farm', 'Sam K.'], ['neighbor5@demo.farm', 'Grace W.']];
function neighborIds() {
  const get = db.prepare('SELECT id FROM users WHERE email = ?');
  const missing = NEIGHBORS.filter(([e]) => !get.get(e));
  if (missing.length) {
    const pw = hashPassword(require('node:crypto').randomBytes(16).toString('hex'));
    const add = db.prepare("INSERT INTO users (email, name, role, salt, password_hash) VALUES (?,?,'buyer',?,?)");
    for (const [e, n] of missing) add.run(e, n, pw.salt, pw.hash);
  }
  return NEIGHBORS.map(([e]) => get.get(e).id);
}
function fillGroup(groupId, farmId, seed) {
  const items = db.prepare('SELECT * FROM listings WHERE farm_id = ? AND active = 1 AND qty_available >= 6 ORDER BY id').all(farmId);
  if (!items.length) return;
  const who = neighborIds();
  const addOrder = db.prepare("INSERT INTO orders (buyer_id,farm_id,fulfillment,note,items_total_cents,group_id) VALUES (?,?,'pickup','',?,?)");
  const addLine = db.prepare('INSERT INTO order_items (order_id,listing_id,name,unit,price_cents,qty) VALUES (?,?,?,?,?,?)');
  const take = db.prepare('UPDATE listings SET qty_available = qty_available - ? WHERE id = ?');
  const n = 2 + (seed % 3);
  for (let k = 0; k < n; k++) {
    const lines = [items[(seed + k) % items.length], items[(seed + k * 2 + 1) % items.length]].filter((x, i, a) => a.indexOf(x) === i);
    const qtys = lines.map((l, i) => (l.price_cents > 3000 ? 1 : 2 + ((seed + k + i) % 3)));
    const total = lines.reduce((t, l, i) => t + Math.round(l.price_cents * qtys[i]), 0);
    const oid = addOrder.run(who[(seed + k) % who.length], farmId, total, groupId).lastInsertRowid;
    lines.forEach((l, i) => { addLine.run(oid, l.id, l.name, l.unit, l.price_cents, qtys[i]); take.run(qtys[i], l.id); });
  }
}

// Keep sample listings looking current. Runs at start-up and every few hours. Never touches real listings.
function refreshSamples() {
  db.exec('BEGIN');
  try {
    const sample = "SELECT id FROM farms WHERE source = 'sample'";
    // Fresh harvest dates: produce within the last few days, shelf-stable goods within the last few weeks.
    db.exec(`UPDATE listings SET harvest_date = date('now', '-' || (id % 4) || ' day') WHERE farm_id IN (${sample})
      AND category IN ('vegetables','fruit','eggs','herbs','flowers','dairy','bakery','poultry')`);
    db.exec(`UPDATE listings SET harvest_date = date('now', '-' || (7 + id % 14) || ' day') WHERE farm_id IN (${sample})
      AND category NOT IN ('vegetables','fruit','eggs','herbs','flowers','dairy','bakery','poultry')`);
    // Top up anything that has nearly sold out.
    db.exec(`UPDATE listings SET qty_available = 12 + (id % 25) WHERE farm_id IN (${sample}) AND qty_available < 4`);
    // Past events move forward by whole weeks, so a Saturday market stays on Saturdays.
    db.exec(`UPDATE events SET date = date(date, '+' || (7 * (CAST((julianday(date('now')) - julianday(date)) / 7 AS INTEGER) + 1)) || ' day')
      WHERE farm_id IN (${sample}) AND removed = 0 AND date < date('now')`);
    // Expired sample group orders that nobody joined are cleared; then each sample farm that takes group orders gets one open drop-off.
    db.exec(`DELETE FROM group_orders WHERE farm_id IN (${sample}) AND status = 'open' AND deadline < date('now')
      AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.group_id = group_orders.id)`);
    // Sample groups whose delivery day has passed were "delivered".
    const done = `SELECT id FROM group_orders WHERE farm_id IN (${sample}) AND status IN ('open','confirmed') AND deliver_date < date('now')`;
    db.exec(`UPDATE orders SET status = 'completed' WHERE group_id IN (${done}) AND status IN ('reserved','ready')`);
    db.exec(`UPDATE group_orders SET status = 'delivered' WHERE id IN (${done})`);
    db.exec("UPDATE users SET name = 'Jordan Lee' WHERE email = 'buyer@demo.farm' AND name = 'Demo Buyer'");
    const open = db.prepare("SELECT 1 FROM group_orders WHERE farm_id = ? AND status = 'open' AND deadline >= date('now')");
    const add = db.prepare(`INSERT INTO group_orders (farm_id,host_id,host_kind,dropoff_name,dropoff_address,lat,lng,place_label,deliver_date,deadline,note)
      VALUES (?,?,?,?,?,?,?,?,date('now', ?),date('now', ?),?)`);
    const buyer = db.prepare("SELECT id FROM users WHERE email = 'buyer@demo.farm'").get();
    const farms = db.prepare("SELECT id, owner_id, name, lat, lng, place_label FROM farms WHERE source = 'sample' AND group_orders = 1").all();
    farms.forEach((f, i) => {
      if (open.get(f.id)) return;
      const town = (f.place_label || '').split(',')[0] || 'town';
      const lead = 3 + (f.id % 4);
      let gid;
      if (buyer && i % 3 === 1) {
        gid = add.run(f.id, buyer.id, 'neighbor', `${town} neighborhood drop-off`, '', f.lat + 0.02, f.lng - 0.02, f.place_label, `+${lead + 2} day`, `+${lead} day`,
          'Hosted by a neighbor. Pick up from my porch between 5 and 7pm on delivery day.');
      } else {
        gid = add.run(f.id, f.owner_id, 'farm', `${town} library parking lot`, '', f.lat + 0.01, f.lng + 0.01, f.place_label, `+${lead + 2} day`, `+${lead} day`,
          'Weekly drop-off. Look for our truck, 5 to 6pm.');
      }
      fillGroup(Number(gid.lastInsertRowid), f.id, f.id + i);
    });
    // Sample groups that nobody has joined yet (for example from an older version) get a few sample neighbors.
    const empty = db.prepare(`SELECT g.id, g.farm_id FROM group_orders g JOIN farms f ON f.id = g.farm_id WHERE f.source = 'sample' AND g.status = 'open'
      AND g.deadline >= date('now') AND (g.host_id = f.owner_id OR g.host_id = ?) AND NOT EXISTS (SELECT 1 FROM orders o WHERE o.group_id = g.id)`).all(buyer ? buyer.id : -1);
    for (const g of empty) fillGroup(g.id, g.farm_id, g.id * 7);
    // Farm updates: if the newest sample update is over a week old, shift them all forward together.
    const newest = db.prepare(`SELECT julianday('now') - julianday(MAX(created_at)) AS age FROM posts WHERE farm_id IN (${sample})`).get();
    if (newest && newest.age > 7) {
      const shift = Math.floor(newest.age) - 1;
      db.prepare(`UPDATE posts SET created_at = datetime(created_at, ?) WHERE farm_id IN (${sample})`).run(`+${shift} day`);
    }
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); console.warn('Sample refresh failed:', e.message); }
}

module.exports = { seedSamples, refreshSamples };
