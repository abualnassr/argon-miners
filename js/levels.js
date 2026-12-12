// js/levels.js — 84 Hand-Crafted Campaign Levels (7 Campaigns) + Workshop Serialization
(function () {
  const CAMPAIGN_LEVELS = [
    // =========================================================================
    // LEVEL 1: FIRST CUT — Teaches Digging, Holding Weight, Wobble & Avalanche
    // =========================================================================
    {
      id: 1,
      campaignId: 1,
      code: 'STRATUM 1-01',
      name: 'First Cut',
      subtitle: 'Read the weight above you. Your rig holds up resting stone until you step away.',
      tip: 'Move with WASD/Arrows. Your rig holds up resting boulders directly above it—step aside and watch them wobble & fall!',
      gemsRequired: 6,
      lavaSpeed: 2.2,
      tags: ['Boulders', 'Avalanche'],
      grid: [
        '################',
        '#M::*::::O:::::#',
        '#:#:::##:::###:#',
        '#:#*:::::O:::::#',
        '#:::#:O:O*O:O::#',
        '###:#::*:*:::::#',
        '#O::#::::::::###',
        '#:::#::O:::O:::#',
        '#*:O:::::*:::::#',
        '#:::::###:::::X#',
        '################'
      ]
    },

    // =========================================================================
    // LEVEL 2: STONE BRIDGE — Teaches Pushing Boulders & Switch Gates
    // =========================================================================
    {
      id: 2,
      campaignId: 1,
      code: 'STRATUM 1-02',
      name: 'Stone Bridge',
      subtitle: 'Shove boulders sideways to bridge pits, weigh down switches, and shield tunnels.',
      tip: 'Push a boulder sideways into an empty space! Push a boulder onto the glowing Switch Plate [S] to open the Gate [G].',
      gemsRequired: 7,
      lavaSpeed: 2.2,
      tags: ['Pushing', 'Switch & Gate'],
      grid: [
        '##################',
        '#M::O.:::::O.:::*#',
        '###.::####.::###:#',
        '#*:.:*::::.::::::#',
        '#::###S#######:::#',
        '#:::::O.:::::#:*:#',
        '#::*:::::O.::#:::#',
        '######::####:#:::#',
        '#*:::#:::::::#G###',
        '#:::::::O.::#....#',
        '#::*::::*:::#::*X#',
        '##################'
      ]
    },

    // =========================================================================
    // LEVEL 3: RUBY SHUTTER — Teaches Laser Emitters & Boulder Shutters
    // =========================================================================
    {
      id: 3,
      campaignId: 1,
      code: 'STRATUM 1-03',
      name: 'Ruby Shutter',
      subtitle: 'Laser beams slice through open space. Dirt and boulders sever the beam.',
      tip: 'Leave dirt in front of Laser Emitters until you are ready, or drop/push a boulder into the beam path as a shutter!',
      gemsRequired: 7,
      lavaSpeed: 2.2,
      tags: ['Lasers', 'Pushing'],
      grid: [
        '##################',
        '#M:::*:::O:::::*:#',
        '#::#####:#####:::#',
        '#>.:.......*.:..*#',
        '#::#####:#####:::#',
        '#::*:::O.::::O.::#',
        '####:#######:#####',
        '#v.#:::::::::::::#',
        '#..#:O.::::::::*:#',
        '#..*.....*..<::::#',
        '#*...#:::::::###X#',
        '##################'
      ]
    },

    // =========================================================================
    // LEVEL 4: SHATTERLIGHT — Teaches Wisps & 3x3 Gem Burst
    // =========================================================================
    {
      id: 4,
      campaignId: 1,
      code: 'STRATUM 1-04',
      name: 'Shatterlight',
      subtitle: 'Wisps hug the cavern walls. Drop a boulder on one to burst it into 9 Argon Gems!',
      tip: 'Notice you need 10 Gems! Climb above a patrolling Wisp and dig the earth under a boulder when the Wisp passes below.',
      gemsRequired: 10,
      lavaSpeed: 2.2,
      tags: ['Wisps', 'Avalanche'],
      grid: [
        '##################',
        '#M::*:::::::*::::#',
        '#:::#O::O#::#O:O##',
        '#:::#::::#::#:::##',
        '#:::#....#::#...*#',
        '#:::#.::.#::#.::.#',
        '#*::#.::.#::#.::.#',
        '#:::#W...#::#...W#',
        '#:::######::######',
        '#::::::::*:::::::#',
        '#:::::######::::X#',
        '##################'
      ]
    },

    // =========================================================================
    // LEVEL 5: THERMAL BREACH — Teaches Spreading Lava & Damming
    // =========================================================================
    {
      id: 5,
      campaignId: 1,
      code: 'STRATUM 1-05',
      name: 'Thermal Breach',
      subtitle: 'Molten magma spreads into every open tunnel. Seal it in with earth and stone.',
      tip: 'Only Earth, Rock, and Boulders hold back Lava! Push boulders to plug magma channels before excavating lower vaults.',
      gemsRequired: 7,
      lavaSpeed: 2.0,
      tags: ['Lava', 'Pushing'],
      grid: [
        '###################',
        '#LL#::::M:::::*:::#',
        '#LL#::O.:::O.:::::#',
        '#::#::#####:#####:#',
        '#:::::*:::#:#*::::#',
        '#O.:::::::#:#:::::#',
        '####:######:#:#####',
        '#*:::#::::*:#::::*#',
        '#::::#::::::#::O.:#',
        '#::*::::*::::::#::#',
        '#::::######::::#X:#',
        '###################'
      ]
    },

    // =========================================================================
    // LEVEL 6: BLOODHOUND PROTOCOL — Teaches Hunters & Deadfall Traps
    // =========================================================================
    {
      id: 6,
      campaignId: 1,
      code: 'STRATUM 1-06',
      name: 'Bloodhound Protocol',
      subtitle: 'Stalker Drones track you through open tunnels. Lure them under hanging stone.',
      tip: 'Hunters chase you through open space and drop a Gem when crushed! Hold up a boulder from below, then step aside as one approaches.',
      gemsRequired: 6,
      lavaSpeed: 2.2,
      tags: ['Hunters', 'Boulders'],
      grid: [
        '###################',
        '#M::*::::O::::O::*#',
        '#::###:#####:###::#',
        '#................:#',
        '#::###:#####:###::#',
        '#*:::#:O:::O:#::H.#',
        '#::::#:#####:#::###',
        '#................:#',
        '####:#:#####:#:####',
        '#..H:#:::*:::#:::*#',
        '#::::#:::::::#:::X#',
        '###################'
      ]
    },

    // =========================================================================
    // LEVEL 7: PRISM & PREDATOR — Combines Lasers + Hunters + Shutters
    // =========================================================================
    {
      id: 7,
      campaignId: 1,
      code: 'STRATUM 1-07',
      name: 'Prism & Predator',
      subtitle: 'Turn the mine’s defenses against its guardians. Lasers vaporize Hunters on contact.',
      tip: 'Unleash the Laser Emitter [>] by digging its dirt plug to zap pursuing Hunters, then drop a boulder to block the beam!',
      gemsRequired: 7,
      lavaSpeed: 2.2,
      tags: ['Lasers', 'Hunters'],
      grid: [
        '####################',
        '#M::::O:::::O:::::*#',
        '####:###:::###:#####',
        '#>:..............H.#',
        '####:###:::###:#####',
        '#*:::O.:::::O.::::*#',
        '#::#####:::#####:::#',
        '#..H............:<:#',
        '#::#####:::#####:::#',
        '#*:::::*:::*:::::::#',
        '#:::::#######:::::X#',
        '####################'
      ]
    },

    // =========================================================================
    // LEVEL 8: MAGMA CRUCIBLE — Combines Lava + Wisps + Boulder Dams
    // =========================================================================
    {
      id: 8,
      campaignId: 1,
      code: 'STRATUM 1-08',
      name: 'Magma Crucible',
      subtitle: 'Divert the volcanic breach before it floods the Wisp sanctuary below.',
      tip: 'Plug the magma shaft with a boulder, then drop boulders onto the patrolling Wisps below to burst them into Argon Gems!',
      gemsRequired: 11,
      lavaSpeed: 2.1,
      tags: ['Lava', 'Wisps'],
      grid: [
        '####################',
        '#LLL#:::M::::*::::*#',
        '#LLL#::O.:::O:::O::#',
        '#:::#::::::###:###:#',
        '#::::::*...#O:::O#:#',
        '######.#####:::::#:#',
        '#*:::#.#...#.....#:#',
        '#::::#.#.W.#..W..#:#',
        '#::*:#.#...#.....#:#',
        '#::::#.#:::###:###:#',
        '#:::::.*:::::*:::X:#',
        '####################'
      ]
    },

    // =========================================================================
    // LEVEL 9: CHAIN REACTION — Introduces Volatile Nitro & Cracked Walls
    // =========================================================================
    {
      id: 9,
      campaignId: 1,
      code: 'STRATUM 1-09',
      name: 'Chain Reaction',
      subtitle: 'Volatile Nitro canisters detonate on impact, shattering reinforced cracked walls.',
      tip: 'Dig under or push Nitro Barrels [B] so they drop onto Cracked Walls [%] and blast open the sealed gem vaults!',
      gemsRequired: 8,
      lavaSpeed: 2.2,
      tags: ['Nitro', 'Cracked Vault'],
      grid: [
        '####################',
        '#M::*:::B:::::B:::*#',
        '#::###:###:::###:::#',
        '#*::::::.:::::.:::*#',
        '#::::::###:::###:::#',
        '#::::::%%%:B:%%%:::#',
        '#::*:::%*%:::%*%::*#',
        '#::::::%%%:.:%%%:::#',
        '#:::::::::%%%::::::#',
        '#::*::::::%*%:::::X#',
        '#:::::::::%%%::::::#',
        '####################'
      ]
    },

    // =========================================================================
    // LEVEL 10: THE GAUNTLET OF ARGON — Combines Wisps + Hunters + Lasers + Gates
    // =========================================================================
    {
      id: 10,
      campaignId: 1,
      code: 'STRATUM 1-10',
      name: 'The Gauntlet of Argon',
      subtitle: 'A high-security deep vault guarded by stalkers, laser grids, and plasma wisps.',
      tip: 'Push a boulder onto the Switch [S] to open the Gate [G], crush the Wisp for a gem shower, and trap the Hunter!',
      gemsRequired: 11,
      lavaSpeed: 2.2,
      tags: ['Wisps', 'Hunters', 'Lasers', 'Switch & Gate'],
      grid: [
        '####################',
        '#M::::*:::::O:::O:*#',
        '#::###:###:###:###:#',
        '#::S.O:::::#O:::O#:#',
        '######:O:::#:::::#:#',
        '#>....:....#.....#:#',
        '######:#####..W..#:#',
        '#*:::#:::::#.....#:#',
        '#::::#.H...###:###:#',
        '#::*:#::::::*::::::#',
        '#::::#######::::G###',
        '#::::*:::::*:::#..X#',
        '####################'
      ]
    },

    // =========================================================================
    // LEVEL 11: CORE MELTDOWN — Combines Twin Lava Vents + Hunters + Nitro
    // =========================================================================
    {
      id: 11,
      campaignId: 1,
      code: 'STRATUM 1-11',
      name: 'Core Meltdown',
      subtitle: 'Twin magma chambers are rupturing. Blast into the lower core and outrun the tide.',
      tip: 'Keep earth walls intact around the Lava! Drop Nitro Barrels [B] to crush Hunters and blast open the Cracked Vault [%].',
      gemsRequired: 9,
      lavaSpeed: 2.1,
      tags: ['Lava', 'Hunters', 'Nitro'],
      grid: [
        '####################',
        '#LL#::M::*:::O.:#LL#',
        '#LL#::###:###:::#LL#',
        '#::#::*:::::*:::#::#',
        '#::::::B:::B:::::::#',
        '####:###:::###::####',
        '#*:::#.H.....#::::*#',
        '#::::###:B:###::O.:#',
        '#::*::::.::::::::::#',
        '#::::::%%%%%::::*..#',
        '#::*:::%%*X%....H..#',
        '#::::::%%%%%:::::::#',
        '####################'
      ]
    },

    // =========================================================================
    // LEVEL 12: HEART OF THE DEEP — Grand Finale (All Hazards & Mechanics)
    // =========================================================================
    {
      id: 12,
      campaignId: 1,
      code: 'STRATUM 1-12',
      name: 'Heart of the Deep',
      subtitle: 'The Campaign 1 finale. Magma, Lasers, Wisps, Hunters, Nitro, and Switch Gates.',
      tip: 'Master the full chain: burst the Wisp for a gem shower, blast the Cracked Vault with Nitro, weight the Switch [S], and extract!',
      gemsRequired: 13,
      lavaSpeed: 2.1,
      tags: ['Lava', 'Lasers', 'Wisps', 'Hunters', 'Nitro', 'Switch & Gate'],
      grid: [
        '######################',
        '#LLL#::M::*:::O.::*C:#',
        '#LLL#::###:###:###:::#',
        '#:::#::#O:::O#:#S::::#',
        '#::::*.#:::::#:#####:#',
        '######:#.....#::::*.:#',
        '#*:::#:#..W..#:O:::::#',
        '#::B:#:#.....#####:::#',
        '#::::#:###:###:::::::#',
        '#::%%%::::*::::O:::::#',
        '#::%*%:::::::#####:::#',
        '#>.:.........H....::G#',
        '#::*:::#####::::*::#X#',
        '######################'
      ]
    },

    // =========================================================================
    // CAMPAIGN 2: QUANTUM COBALT VAULTS (LEVELS 13 - 24)
    // Signature Mechanic: Quantum Warp Pads [T] + Cobalt Cryo-Strata Biome
    // =========================================================================
    {
      id: 13,
      campaignId: 2,
      code: 'STRATUM 2-01',
      name: 'Quantum Leap',
      subtitle: 'Step onto a Quantum Warp Pad [T]—or shove a boulder onto one—to teleport across solid rock!',
      tip: 'Push the top boulder onto the Warp Pad [T] so it teleports onto the lower chamber, then push it onto the Switch [S]!',
      gemsRequired: 6,
      lavaSpeed: 2.2,
      tags: ['Warp Pad', 'Switch & Gate'],
      grid: [
        '##################',
        '#M::*:::O.T.::::*#',
        '#######:#######::#',
        '#*:::::::.*::::::#',
        '#::#####:######::#',
        '#::#...T....S.#::#',
        '#::#:*::::::*:#::#',
        '#::############::#',
        '#*:::::*:::::::G##',
        '#:::::#####:::#.X#',
        '##################'
      ]
    },
    {
      id: 14,
      campaignId: 2,
      code: 'STRATUM 2-02',
      name: 'Tele-Frag Drop',
      subtitle: 'Teleport a falling boulder directly into the ceiling of a sealed Wisp sanctuary!',
      tip: 'Push or drop a boulder into the upper Warp Pad [T] when the Wisp [W] patrols under the destination Warp Pad [T]!',
      gemsRequired: 10,
      lavaSpeed: 2.2,
      tags: ['Warp Pad', 'Wisps'],
      grid: [
        '##################',
        '#M::*:::O.T.::::*#',
        '#::#####:#####:::#',
        '#*:::::*:::::*:::#',
        '######:###########',
        '#::::#:#....T...##',
        '#*:::#:#.::...::##',
        '#::::#:#.::...::##',
        '#::::#:#W.......##',
        '#::::#:#####:#####',
        '#::::::*:::::::X:#',
        '##################'
      ]
    },
    {
      id: 15,
      campaignId: 2,
      code: 'STRATUM 2-03',
      name: 'Laser Relay',
      subtitle: 'Ruby beams guard the lower vault. Teleport a stone shutter straight into the beam path.',
      tip: 'Shove the boulder into the top Warp Pad [T] to teleport it in front of the Laser Emitter [>] and block the lethal beam!',
      gemsRequired: 7,
      lavaSpeed: 2.2,
      tags: ['Warp Pad', 'Lasers'],
      grid: [
        '##################',
        '#M:::*:::O.T.:::*#',
        '#::#####:######::#',
        '#*:::::*::::::*::#',
        '######:########::#',
        '#>..T....*....*.:#',
        '######:########::#',
        '#*:::::*:::::*:::#',
        '#::#####:######::#',
        '#::::::*:::::::X:#',
        '##################'
      ]
    },
    {
      id: 16,
      campaignId: 2,
      code: 'STRATUM 2-04',
      name: 'Payload Delivery',
      subtitle: 'Send a Volatile Nitro canister through the quantum vortex to breach a sealed vault.',
      tip: 'Push the Nitro Barrel [B] onto the Warp Pad [T] so it teleports above the Cracked Vault [%] and drops to detonate!',
      gemsRequired: 8,
      lavaSpeed: 2.2,
      tags: ['Warp Pad', 'Nitro'],
      grid: [
        '####################',
        '#M:::*:::B.T.:::::*#',
        '#::#####:#######:::#',
        '#*:::::*:::::::*:::#',
        '#::::::#########:::#',
        '#::::::#...T...#:::#',
        '#::*:::###...###::*#',
        '#::::::%%%...%%%:::#',
        '#::::::%*%.%.%*%:::#',
        '#::*:::%%%:*:%%%::X#',
        '####################'
      ]
    },
    {
      id: 17,
      campaignId: 2,
      code: 'STRATUM 2-05',
      name: 'Stalker Blink',
      subtitle: 'Outmaneuver pursuing Hunters by blinking across the cavern and dropping stone from above.',
      tip: 'Use the Warp Pad [T] to blink to the upper gallery, then drop boulders on the Stalker Hunters [H] below!',
      gemsRequired: 8,
      lavaSpeed: 2.2,
      tags: ['Warp Pad', 'Hunters'],
      grid: [
        '####################',
        '#..T.::*:::O:::O::*#',
        '####:###:###:###:::#',
        '#M:::*:::::*:::::*:#',
        '#::#####:###:#####:#',
        '#................H.#',
        '#::#####:###:#####:#',
        '#*:::::*:::::*::T.:#',
        '#::#####:###:#####:#',
        '#..H..........*:::X#',
        '####################'
      ]
    },
    {
      id: 18,
      campaignId: 2,
      code: 'STRATUM 2-06',
      name: 'Dual Vortex',
      subtitle: 'Two independent Warp Pad pairs weave through a laser-guarded cobalt labyrinth.',
      tip: 'Notice there are 4 Warp Pads [T] paired in sequence (1↔2 and 3↔4)! Route the boulder to the Switch [S].',
      gemsRequired: 8,
      lavaSpeed: 2.2,
      tags: ['Warp Pad', 'Lasers', 'Switch & Gate'],
      grid: [
        '####################',
        '#M::*:::O.T.::::::*#',
        '#::#####:#######:::#',
        '#*:::::*::.T...S:::#',
        '#::#####:#########:#',
        '#>.:.*:::::O.T.::*:#',
        '#::#####:#########:#',
        '#*:::::*::.T...*:::#',
        '#::#####:###########',
        '#::::::*:::::::G..X#',
        '####################'
      ]
    },
    {
      id: 19,
      campaignId: 2,
      code: 'STRATUM 2-07',
      name: 'Magma Siphon',
      subtitle: 'Teleport boulders into the path of a volcanic breach before it floods the lower cobalt chamber.',
      tip: 'Push boulders into the upper Warp Pad [T] so they appear directly in front of the spreading Lava [L] below!',
      gemsRequired: 8,
      lavaSpeed: 2.0,
      tags: ['Warp Pad', 'Lava', 'Pushing'],
      grid: [
        '####################',
        '#M::*:::O.T.:::O::*#',
        '#::#####:#####:###:#',
        '#*:::::*:::::*::::*#',
        '######:#############',
        '#LLL:..T.::::*::::*#',
        '#LLL:#####:#####:::#',
        '#*:::::::*:::::*:::#',
        '#::#####:#####:###:#',
        '#::::::*:::::*:::X:#',
        '####################'
      ]
    },
    {
      id: 20,
      campaignId: 2,
      code: 'STRATUM 2-08',
      name: 'Quantum Ambush',
      subtitle: 'Stalker Hunters patrol both galleries. Blink between strata and crush them from above.',
      tip: 'Use the Warp Pad [T] to lure Hunters [H] under suspended boulders, or use your Bot Superpower [F]!',
      gemsRequired: 8,
      lavaSpeed: 2.2,
      tags: ['Warp Pad', 'Hunters', 'Boulders'],
      grid: [
        '####################',
        '#M::*:::O::::O::T.*#',
        '#::###:###::###:####',
        '#..H..............*#',
        '#::###:###::###:####',
        '#*::T.::O::::O::::*#',
        '####:###:###::###::#',
        '#*..............H..#',
        '####:###:###::###::#',
        '#::::::*:::::*:::X:#',
        '####################'
      ]
    },
    {
      id: 21,
      campaignId: 2,
      code: 'STRATUM 2-09',
      name: 'Warp Detonation',
      subtitle: 'Chain two Nitro canisters across a quantum bridge to shatter the twin bedrock vaults.',
      tip: 'Push the Nitro Barrel [B] into the Warp Pad [T] so it drops onto the lower Nitro & Cracked Walls [%]!',
      gemsRequired: 9,
      lavaSpeed: 2.2,
      tags: ['Warp Pad', 'Nitro'],
      grid: [
        '####################',
        '#M::*:::B.T.:::B::*#',
        '#::#####:#####:###:#',
        '#*:::::*:::::.:*::*#',
        '#::::::#######.#####',
        '#::*:::###..T..###*#',
        '#::::::%%%..B..%%%:#',
        '#::::::%*%.%%%.%*%:#',
        '#::*:::%%%:%*%:%%%:#',
        '#::::::::::%%%:::X:#',
        '####################'
      ]
    },
    {
      id: 22,
      campaignId: 2,
      code: 'STRATUM 2-10',
      name: 'Twin Sanctuaries',
      subtitle: 'Two Wisp chambers sealed behind solid rock. Teleport boulders into both ceilings!',
      tip: 'Use both Warp Pad pairs [T] to drop boulders onto the two patrolling Wisps [W] and harvest 14 Argon Gems!',
      gemsRequired: 14,
      lavaSpeed: 2.2,
      tags: ['Warp Pad', 'Wisps'],
      grid: [
        '####################',
        '#M::*::O.T.::::::::#',
        '#::###:#####:#####:#',
        '#*:::::#.T.#:#*::::#',
        '######:#.W.#:#O.T::#',
        '#*:::::#...#:#:#####',
        '#::::###:###:#.#.T.#',
        '#::*:::::*:::#.#.W.#',
        '#::::#####:::#::...#',
        '#::::*:::#####::::X#',
        '####################'
      ]
    },
    {
      id: 23,
      campaignId: 2,
      code: 'STRATUM 2-11',
      name: 'Cobalt Crossfire',
      subtitle: 'Intersecting ruby lasers and stalker drones guard the deep warp nexus.',
      tip: 'Teleport boulders through [T] to shutter the lasers [>] [<] and trap the Hunter [H] before unlocking [G]!',
      gemsRequired: 9,
      lavaSpeed: 2.1,
      tags: ['Warp Pad', 'Lasers', 'Hunters', 'Switch Gate'],
      grid: [
        '####################',
        '#M::*:::O.T.:::O::*#',
        '#::#####:#####:###:#',
        '#>..T....*.....S.:*#',
        '#::#####:#####:###:#',
        '#*:::::*:::::.:*:::#',
        '#::#####:#####.#####',
        '#..H.........*...<:#',
        '#::#####:#####:#####',
        '#*:::::*:::::*:::GX#',
        '####################'
      ]
    },
    {
      id: 24,
      campaignId: 2,
      code: 'STRATUM 2-12',
      name: 'Singularity Nexus',
      subtitle: 'Campaign 2 Finale: Master quantum teleportation amidst magma, lasers, and plasma wisps.',
      tip: 'Teleport the boulder through [T] to crush the Wisp, dam the magma, weight the Switch [S], and reach the Exit [X]!',
      gemsRequired: 12,
      lavaSpeed: 2.1,
      tags: ['Warp Pad', 'Lava', 'Wisps', 'Lasers', 'Switch & Gate'],
      grid: [
        '######################',
        '#LLL#::M::*::O.T.::*C#',
        '#LLL#::###:#######:::#',
        '#:::#::*:::::*:::S:::#',
        '#:::::O.:::::#######:#',
        '######:#######..T..#:#',
        '#*:::#:#.....#.::..#:#',
        '#::::#:#..W..#.::..#:#',
        '#::*:#:#.....#W....#:#',
        '#>.:.#:###:#########:#',
        '#::*:::::*:::::*:::#G#',
        '#:::::######:::::::#X#',
        '######################'
      ]
    },

    // =========================================================================
    // CAMPAIGN 3: OBSIDIAN INFERNO (LEVELS 25 - 36)
    // Signature Mechanic: Cryo-Stasis Cores [F] + Core Emperor Boss [K]
    // =========================================================================
    {
      id: 25,
      campaignId: 3,
      code: 'STRATUM 3-01',
      name: 'Flash Freeze',
      subtitle: 'Cryo-Stasis Cores [F] petrify nearby molten magma into diggable earth and halt lava flow!',
      tip: 'Grab the glowing blue Cryo-Stasis Core [F] right next to the Lava chamber to petrify the magma into solid Earth [:]!',
      gemsRequired: 7,
      lavaSpeed: 1.9,
      tags: ['Cryo Core', 'Lava'],
      grid: [
        '##################',
        '#M::*::::F::::::*#',
        '#::###:LLLLL:###*#',
        '#*:::#:LLLLL:#::*#',
        '#::::#:LL*LL:#:::#',
        '#::::###:::###:::#',
        '#*:::::*:::F::::*#',
        '#*:::###:LLLLL:###',
        '#::*:::::LLLLL:::#',
        '#::::###:LL*LL:X:#',
        '##################'
      ]
    },
    {
      id: 26,
      campaignId: 3,
      code: 'STRATUM 3-02',
      name: 'Frozen Predators',
      subtitle: 'Triggering a Cryo-Stasis Core [F] freezes all Hunters and Wisps solid in ice for 4.5 seconds!',
      tip: 'Grab the Cryo-Core [F] as the Hunters [H] approach to freeze them in place, then drop boulders on their heads!',
      gemsRequired: 7,
      lavaSpeed: 2.0,
      tags: ['Cryo Core', 'Hunters'],
      grid: [
        '###################',
        '#M::*:::O::::O:::*#',
        '#::###::#::::#::###',
        '#....F..:....:..H.#',
        '#::###:######:###:#',
        '#*:::#:O::::O:#::*#',
        '#::::#:#::::#:#:::#',
        '#..H...:..F.:....*#',
        '#::#####::::#####:#',
        '#*:::::*::::*::::X#',
        '###################'
      ]
    },
    {
      id: 27,
      campaignId: 3,
      code: 'STRATUM 3-03',
      name: 'Glacial Breach',
      subtitle: 'Petrify the upper magma sea with Cryo-Stasis, then blast the Cracked Vault below with Nitro.',
      tip: 'Trigger the Cryo-Core [F] to freeze the magma flood, then drop the Nitro Barrel [B] onto the Cracked Vault [%]!',
      gemsRequired: 8,
      lavaSpeed: 1.85,
      tags: ['Cryo Core', 'Lava', 'Nitro'],
      grid: [
        '####################',
        '#LLL:F:M::*:::B:::*#',
        '#LLL:###:###:###:::#',
        '#*:::::*::.::*::::*#',
        '#::::###::.::###:::#',
        '#::*:::%%%B%%%::::*#',
        '#::::::%*%%%*%:::::#',
        '#::::::%%%*%%%::F::#',
        '#::*:::::*::::LLLL:#',
        '#::::######:::LL*X:#',
        '####################'
      ]
    },
    {
      id: 28,
      campaignId: 3,
      code: 'STRATUM 3-04',
      name: 'Cryo-Warp Heist',
      subtitle: 'Combine Quantum Warp Pads [T] with Cryo-Stasis Cores [F] to raid a submerged magma vault.',
      tip: 'Step onto the Warp Pad [T] to blink into the lower chamber, trigger the Cryo-Core [F] to petrify the Lava, and weight [S]!',
      gemsRequired: 8,
      lavaSpeed: 1.85,
      tags: ['Cryo Core', 'Warp Pad', 'Lava', 'Switch & Gate'],
      grid: [
        '####################',
        '#M::*:::O.::::T:::*#',
        '#::###:###:::#####:#',
        '#*:::S:::::*:::::*:#',
        '####################',
        '#..T.::::FLLL::*::*#',
        '#::#####::LLL::::###',
        '#*:::::*::LLL::*::*#',
        '#::::#######:#######',
        '#::*:::::*::::::G.X#',
        '####################'
      ]
    },
    {
      id: 29,
      campaignId: 3,
      code: 'STRATUM 3-05',
      name: 'Thermal Overdrive',
      subtitle: 'High-velocity magma, ruby lasers, and plasma wisps. Chain your Cryo-Cores to survive!',
      tip: 'Use the first Cryo-Core [F] to petrify the left lava vent, crush the Wisp [W] for 9 gems, and shutter the Laser [>]!',
      gemsRequired: 12,
      lavaSpeed: 1.75,
      tags: ['Cryo Core', 'Lava', 'Wisps', 'Lasers'],
      grid: [
        '####################',
        '#LLL:F:M::*:::O:::O#',
        '#LLL:###:###:###:::#',
        '#*:::::*:#O:::O#::*#',
        '####:###:#:::::#:::#',
        '#>.:...O.#.....#:::#',
        '####:###:#..W..#:F:#',
        '#*:::::*:#.....#:LL#',
        '#::::###:###:###:LL#',
        '#::*:::::*:::::*:X:#',
        '####################'
      ]
    },
    {
      id: 30,
      campaignId: 3,
      code: 'STRATUM 3-06',
      name: 'Sub-Zero Shatter',
      subtitle: 'Freeze patrolling Wisps at the exact moment they pass beneath suspended boulders!',
      tip: 'Trigger the Cryo-Core [F] when a Wisp [W] steps directly under a boulder, then dig the support to crush it effortlessly!',
      gemsRequired: 12,
      lavaSpeed: 1.85,
      tags: ['Cryo Core', 'Wisps', 'Boulders'],
      grid: [
        '####################',
        '#M::*:::F::::*::::*#',
        '#::###:#O:::O#:###:#',
        '#*:::#:#:::::#:#::*#',
        '#::::#:#.....#:#:::#',
        '#::::#:#..W..#:#F::#',
        '#::*:#:#.....#:#O::#',
        '#::::#:###:###:#:::#',
        '#::::*:::::*:::#W..#',
        '#::::######::::###X#',
        '####################'
      ]
    },
    {
      id: 31,
      campaignId: 3,
      code: 'STRATUM 3-07',
      name: 'Obsidian Lock',
      subtitle: 'A Switch Plate buried beneath active magma holds the only key to the Forcefield Gate.',
      tip: 'Trigger the Cryo-Core [F] near the Lava pool to petrify it into Earth, dig it out, and drop a boulder onto the Switch [S]!',
      gemsRequired: 8,
      lavaSpeed: 1.8,
      tags: ['Cryo Core', 'Lava', 'Switch & Gate'],
      grid: [
        '####################',
        '#M::*:::O::::O::::*#',
        '#::###:###::###::###',
        '#*:::#:::FLLL::*::*#',
        '#::::###::LLL::::###',
        '#::*::::::LLL::*::*#',
        '#::::###::..S..::###',
        '#*:::::*::#####::::#',
        '#::::###::::*::::G##',
        '#::*:::::*::::::#.X#',
        '####################'
      ]
    },
    {
      id: 32,
      campaignId: 3,
      code: 'STRATUM 3-08',
      name: 'Permafrost Gauntlet',
      subtitle: 'Three Stalker Hunters and a ruby laser grid stand between you and the deep obsidian core.',
      tip: 'Use the Cryo-Cores [F] to freeze the Stalker Hunters [H], then crush them with boulders or zap them with the Laser [>]!',
      gemsRequired: 9,
      lavaSpeed: 1.85,
      tags: ['Cryo Core', 'Hunters', 'Lasers'],
      grid: [
        '####################',
        '#M::*:::O::::O::::*#',
        '#::###:###::###:####',
        '#..F........H.....*#',
        '#::###:###::###:####',
        '#>.:.*::O::::O::::*#',
        '#::###:###::###:####',
        '#*....H.....F...H..#',
        '#::###:###::###:####',
        '#::::*:::::*::::::X#',
        '####################'
      ]
    },
    {
      id: 33,
      campaignId: 3,
      code: 'STRATUM 3-09',
      name: 'Magma Chamber Alpha',
      subtitle: 'Four volcanic vents surround the central gem vault. Chain Cryo-Cores to petrify them all!',
      tip: 'Move swiftly from one Cryo-Core [F] to the next to petrify all 4 Lava vents and claim the Argon Gems inside!',
      gemsRequired: 10,
      lavaSpeed: 1.75,
      tags: ['Cryo Core', 'Lava', 'Nitro'],
      grid: [
        '####################',
        '#LLL#::M:::::*:#LLL#',
        '#LLL#::###:###:#LLL#',
        '#::*F::*:::::*:F*::#',
        '#:::::::::B::::::::#',
        '#:::###:%%%%%:###::#',
        '#::F*:::%*C*%::*F::#',
        '#LLL#:::%%%%%::#LLL#',
        '#LLL#::*:::::*:#LLL#',
        '#::*#####:::*###::X#',
        '####################'
      ]
    },
    {
      id: 34,
      campaignId: 3,
      code: 'STRATUM 3-10',
      name: 'Cryo-Teleport Matrix',
      subtitle: 'Blink across magma rivers with Quantum Warp Pads and freeze the abyssal guardians.',
      tip: 'Step into Warp Pad [T] to reach the Cryo-Core [F], petrify the central magma chamber, and drop Nitro [B] on the vault!',
      gemsRequired: 10,
      lavaSpeed: 1.75,
      tags: ['Cryo Core', 'Warp Pad', 'Lava', 'Nitro'],
      grid: [
        '####################',
        '#M::*:::B.T.:::O::*#',
        '#::#####:#####:###:#',
        '#*:::::*:::::*:::::#',
        '####################',
        '#..T.::::FLLL::*::*#',
        '#::#####::LLL::::###',
        '#*:::::*::%%%B%%%:*#',
        '#::::###::%*%%%*%::#',
        '#::*::::::%%%*%%%:X#',
        '####################'
      ]
    },
    {
      id: 35,
      campaignId: 3,
      code: 'STRATUM 3-11',
      name: 'Inferno Protocol',
      subtitle: 'The penultimate trial before the Emperor’s throne room. Every hazard at maximum intensity.',
      tip: 'Petrify the upper lava with [F], teleport the boulder through [T] to burst the Wisp [W], and unlock the Gate [G]!',
      gemsRequired: 13,
      lavaSpeed: 1.75,
      tags: ['Cryo Core', 'Warp Pad', 'Lava', 'Wisps', 'Hunters', 'Switch & Gate'],
      grid: [
        '######################',
        '#LLL:F:M::*::O.T.::*C#',
        '#LLL:###:###:#######:#',
        '#*::::*.:#O:::O#::S.:#',
        '######:#:#:::::#:#####',
        '#*::B#:#:#..T..#::::*#',
        '#::::#:#:#.....#:O:::#',
        '#::%%%:#:#..W..#####:#',
        '#::%*%:#:#.....#::F::#',
        '#>.:...#:###:###:LLLL#',
        '#::*:::::*..H....LL*G#',
        '#:::::######::::*::#X#',
        '######################'
      ]
    },
    {
      id: 36,
      campaignId: 3,
      code: 'STRATUM 3-12',
      name: 'Emperor of the Core',
      subtitle: 'GRAND BOSS FINALE: Defeat the 3-HP Core Emperor Boss Mech [K] with Boulders, Nitro, or Superpowers!',
      tip: 'BOSS BATTLE: Drop Boulders [O], detonate Nitro [B]/Charges [C], or fire your Bot Superpower [F] to hit the Core Emperor [K] 3 times! Each hit drops 3 Gems, and defeating it bursts into 9 Gems!',
      gemsRequired: 15,
      lavaSpeed: 1.85,
      tags: ['Core Boss', 'Cryo Core', 'Warp Pad', 'Nitro', 'Lava'],
      grid: [
        '######################',
        '#LLL:F:M::*:::C:::T:*#',
        '#LLL:###:###:###:###:#',
        '#*::::*.:#O:::B:::O#:#',
        '######:#:#:::::::::#:#',
        '#*::C#:#:#.........#:#',
        '#::::#:#:#....K....#:#',
        '#::O.#:#:#.........#:#',
        '#::::#:#:#####:#####:#',
        '#..T.#:*:::::::F:LLLL#',
        '#::*:::::*::::*.:LL*X#',
        '######################'
      ]
    },

    // =========================================================================
    // CAMPAIGN 4: BIO-SPORE ABYSS (STRATUM 4-01 TO 4-12)
    // =========================================================================
    {
      id: 37,
      campaignId: 4,
      code: 'STRATUM 4-01',
      name: 'Spore Canopy',
      subtitle: 'Welcome to the Bio-Spore Abyss! Bounce Mushroom Pads [U] ricochet falling boulders up to 3 tiles sideways!',
      tip: 'NEW MECHANIC: Drop the Boulder [O] onto the Bounce Mushroom Pad [U] to ricochet it sideways onto the Switch [S]! Stepping on [U] also springs you forward!',
      gemsRequired: 7,
      lavaSpeed: 2.0,
      tags: ['Bounce Pad', 'Switch & Gate'],
      grid: [
        '##################',
        '#M::*:::O:::::::*#',
        '#::###:#:#:#####:#',
        '#*::::::.::::::*:#',
        '######::U..S:#####',
        '#*:::::#####::::*#',
        '#:::O::::::::O:::#',
        '#::###:::::::###:#',
        '#*:::::*:::*::::G#',
        '#:::::######:::#X#',
        '##################'
      ]
    },
    {
      id: 38,
      campaignId: 4,
      code: 'STRATUM 4-02',
      name: 'Mycelium Trail',
      subtitle: 'Bio-Spore Creepers [E] patrol open tunnels and regrow Spore-Earth behind themselves every 4 steps!',
      tip: 'NEW ENEMY: Crush the Spore Creeper [E] with an overhead Boulder [O]! It bursts into 3 Argon Gems and sprouts a new Bounce Pad [U]!',
      gemsRequired: 8,
      lavaSpeed: 2.0,
      tags: ['Spore Creeper', 'Bounce Pad'],
      grid: [
        '##################',
        '#M::*::::O::::::*#',
        '#::####:::::####:#',
        '#*::::#:::::#::*:#',
        '#:::::#.....#::::#',
        '#::O::#.E...#::O:#',
        '#:::::#.....#::::#',
        '#::####:::::####:#',
        '#*:::::*:U:*:::::#',
        '#:::::######::::X#',
        '##################'
      ]
    },
    {
      id: 39,
      campaignId: 4,
      code: 'STRATUM 4-03',
      name: 'Ricochet Chasm',
      subtitle: 'Fling a volatile Nitro Barrel [B] across the chasm using a Bounce Mushroom Pad [U]!',
      tip: 'Dig the Earth under the Nitro Barrel [B] so it drops onto the Bounce Pad [U] and ricochets into the Cracked Vault [%]!',
      gemsRequired: 8,
      lavaSpeed: 2.0,
      tags: ['Bounce Pad', 'Nitro'],
      grid: [
        '##################',
        '#M::*:::B:::::::*#',
        '#::###:#:#:#####:#',
        '#*::::::.::::::*:#',
        '######::U..%%%####',
        '#*:::::###:%*%::*#',
        '#:::O::::::%%%:::#',
        '#::###:::::::###:#',
        '#*:::::*:::*:::::#',
        '#:::::######::::X#',
        '##################'
      ]
    },
    {
      id: 40,
      campaignId: 4,
      code: 'STRATUM 4-04',
      name: 'Fungal Regrowth',
      subtitle: 'Twin Spore Creepers [E] are sealing the lower corridors with regrowing moss.',
      tip: 'Crush both Spore Creepers [E] with Boulders [O] for 6 bonus Argon Gems before their regrown earth blocks your escape!',
      gemsRequired: 9,
      lavaSpeed: 2.0,
      tags: ['Spore Creeper', 'Bounce Pad'],
      grid: [
        '####################',
        '#M::*:::O::::O::::*#',
        '#::###:###::###:####',
        '#*:::#::.::::.::#:*#',
        '#::::#..E....E..#::#',
        '#::U.#..........#U:#',
        '#::::####::::####::#',
        '#*::::::*::::*::::*#',
        '#:::O::::::::::O:::#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 41,
      campaignId: 4,
      code: 'STRATUM 4-05',
      name: 'Canopy Laser Shield',
      subtitle: 'Bounce a Boulder [O] sideways into the path of a ruby laser emitter [>]!',
      tip: 'Drop the upper Boulder [O] onto the Bounce Pad [U] so it ricochets right in front of the Laser [>] and shields the lower gems!',
      gemsRequired: 8,
      lavaSpeed: 2.0,
      tags: ['Bounce Pad', 'Lasers', 'Spore Creeper'],
      grid: [
        '####################',
        '#M::*:::O:::::::::*#',
        '#::###:#:#:#######:#',
        '#*::::::.::::::::*:#',
        '#>.....:U..*...*..:#',
        '######:###########:#',
        '#*:::::#.....#::::*#',
        '#:::O:::.E...#::O::#',
        '#::::::#.....#:::::#',
        '#::*:::#######::::X#',
        '####################'
      ]
    },
    {
      id: 42,
      campaignId: 4,
      code: 'STRATUM 4-06',
      name: 'Spore & Magma',
      subtitle: 'Rising magma threatens the bioluminescent grove. Plug the vent or freeze it with [F]!',
      tip: 'Bounce a Boulder [O] off [U] to weight the Switch [S], or trigger the Cryo-Stasis Core [F] to petrify the lava!',
      gemsRequired: 9,
      lavaSpeed: 2.1,
      tags: ['Bounce Pad', 'Lava', 'Cryo Core', 'Spore Creeper', 'Switch & Gate'],
      grid: [
        '####################',
        '#LLL:F:M::*:::O:::*#',
        '#LLL:###:###:#:#:###',
        '#*::::*:::::::.:::*#',
        '######:######:U..S:#',
        '#*:::::#.....#####:#',
        '#:::O:::.E...#::::*#',
        '#::::::#.....#::O::#',
        '#*:::::###:###::::G#',
        '#:::::######::::*#X#',
        '####################'
      ]
    },
    {
      id: 43,
      campaignId: 4,
      code: 'STRATUM 4-07',
      name: 'Warp Spore Nexus',
      subtitle: 'Combine Bounce Mushroom Pads [U] with Quantum Warp Pads [T] for a double-stage trajectory!',
      tip: 'Drop the Boulder [O] onto [U] so it ricochets into the Warp Pad [T] and teleports directly above the Spore Creeper [E]!',
      gemsRequired: 10,
      lavaSpeed: 2.0,
      tags: ['Bounce Pad', 'Warp Pad', 'Spore Creeper'],
      grid: [
        '####################',
        '#M::*:::O:::::::::*#',
        '#::###:#:#:#######:#',
        '#*::::::.::::::::*:#',
        '######::U..T.#####:#',
        '#*:::::#####:#..T.:#',
        '#:::O::::::::#:::::#',
        '#::###:::::::#.E..:#',
        '#*:::::*:::*:#....:#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 44,
      campaignId: 4,
      code: 'STRATUM 4-08',
      name: 'Bioluminescent Vault',
      subtitle: 'Stalker Hunters [H] and Spore Creepers [E] prowl beneath twin bounce cannons.',
      tip: 'Use the Bounce Pads [U] to launch Nitro Barrels [B] into the lower cages, blasting both creatures and Cracked Walls [%]!',
      gemsRequired: 10,
      lavaSpeed: 2.0,
      tags: ['Bounce Pad', 'Spore Creeper', 'Hunters', 'Nitro'],
      grid: [
        '####################',
        '#M::*:::B::::B::::*#',
        '#::###:#:#::#:#:####',
        '#*::::::.::::.::::*#',
        '######::U..::U..####',
        '#*:::::###::###:::*#',
        '#::::::%.E..H.%::::#',
        '#:::O::%......%::O:#',
        '#*:::::%%%**%%%:::*#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 45,
      campaignId: 4,
      code: 'STRATUM 4-09',
      name: 'Emerald Cascade',
      subtitle: 'A vertical chain of Bounce Pads [U] zig-zags boulders down the emerald shaft.',
      tip: 'Release the top Boulder [O] and watch it cascade across the Bounce Pads [U] to crush the Wisp [W] at the bottom!',
      gemsRequired: 11,
      lavaSpeed: 2.0,
      tags: ['Bounce Pad', 'Wisps', 'Spore Creeper'],
      grid: [
        '####################',
        '#M::*:::O:::::::::*#',
        '#::###:#:#:#######:#',
        '#*::::::.::::::::*:#',
        '######::U..:######:#',
        '#*:::::###:.::::::*#',
        '#:::O::::::U..:#####',
        '#::###:::::###:...:#',
        '#*:::::E::::::.W..:#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 46,
      campaignId: 4,
      code: 'STRATUM 4-10',
      name: 'Chlorophyll Siege',
      subtitle: 'Crossfire lasers and creeping spores guard the deep emerald reservoir.',
      tip: 'Use the Seismic Charge [C] or Nitro [B] to breach the central wall, and crush the Spore Creepers [E] for 6 gems!',
      gemsRequired: 11,
      lavaSpeed: 1.95,
      tags: ['Spore Creeper', 'Bounce Pad', 'Lasers', 'Charges'],
      grid: [
        '####################',
        '#M::*:C:O::::O::B:*#',
        '#::###:###::###:####',
        '#*:::#::.::::.::#:*#',
        '#>...#..E....E..#.<#',
        '####:#..........#:##',
        '#*:::#:U::::::U:#:*#',
        '#::::#####%%#####::#',
        '#*::::*:::**:*::::*#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 47,
      campaignId: 4,
      code: 'STRATUM 4-11',
      name: 'Overgrowth Protocol',
      subtitle: 'Three Spore Creepers [E], active magma, and dual Forcefield Gates [G]!',
      tip: 'Ricochet a Boulder [O] off [U] onto the Switch [S], petrify the magma with [F], and harvest the Spore Creepers!',
      gemsRequired: 12,
      lavaSpeed: 1.85,
      tags: ['Spore Creeper', 'Bounce Pad', 'Cryo Core', 'Switch & Gate'],
      grid: [
        '######################',
        '#LLL:F:M::*:::O:::::*#',
        '#LLL:###:###:#:#:#####',
        '#*::::*:::::::.:::::*#',
        '######:######:U..S:###',
        '#*:::::#.....#####::*#',
        '#:::O::#.E...#.E...::#',
        '#::::::#.....#.....::#',
        '#*:::::###:#######::G#',
        '#::*:::::*..E..*::::G#',
        '#:::::########::::*#X#',
        '######################'
      ]
    },
    {
      id: 48,
      campaignId: 4,
      code: 'STRATUM 4-12',
      name: 'Heart of the Mycelium',
      subtitle: 'CAMPAIGN 4 FINALE: Master every Bounce Pad [U], Warp Pad [T], and Spore Creeper [E] in the Emerald Core!',
      tip: 'Drop Boulders [O] onto the Bounce Pads [U] to trigger the Warp Pad [T], shatter the Wisp [W], and unlock the Exit [X]!',
      gemsRequired: 14,
      lavaSpeed: 1.85,
      tags: ['Bounce Pad', 'Spore Creeper', 'Warp Pad', 'Wisps', 'Nitro', 'Switch & Gate'],
      grid: [
        '######################',
        '#M::*:::O::::B::::O:*#',
        '#::###:#:#::#:#::###:#',
        '#*::::::.::::.::::.:*#',
        '######::U..T:U..S:####',
        '#*:::::#####:####:::*#',
        '#:::O::#..T..#..E...:#',
        '#::::::#.....#......:#',
        '#::U:::###.W.######:G#',
        '#*:::::*:....:*::::*G#',
        '#:::::########::::*#X#',
        '######################'
      ]
    },

    // =========================================================================
    // CAMPAIGN 5: CLOCKWORK PRISM FOUNDRY (STRATUM 5-01 TO 5-12)
    // =========================================================================
    {
      id: 49,
      campaignId: 5,
      code: 'STRATUM 5-01',
      name: 'Refraction Chamber',
      subtitle: 'Welcome to the Clockwork Prism Foundry! Push 45° Crystal Prism Mirrors [P] to bend Laser Beams 90°!',
      tip: 'NEW MECHANIC: Dig right along the top, then down the right side. Push the Crystal Prism Mirror [P] LEFT 3 times until it sits under the vault shaft — it bends the Laser [>] 90° upward to superheat the Nitro Barrel [B] and breach the vault!',
      gemsRequired: 7,
      lavaSpeed: 2.0,
      tags: ['Prism Mirror', 'Lasers', 'Nitro'],
      grid: [
        '##################',
        '#M::*:::::::::::*#',
        '#::###:::%*B*%:::#',
        '#*:::::::%%%%%::*#',
        '#::::::::##.###::#',
        '#>............P.*#',
        '#::#####:::::#####',
        '#*:::::*:::::*:::#',
        '#:::O::::::::O:::#',
        '#:::::######::::X#',
        '##################'
      ]
    },
    {
      id: 50,
      campaignId: 5,
      code: 'STRATUM 5-02',
      name: 'Tesla Coil Guard',
      subtitle: 'Shielded Tesla Sentries [A] have an electromagnetic top dome that vaporizes falling boulders!',
      tip: 'NEW ENEMY: Ordinary falling Boulders [O] bounce off a Tesla Sentry’s [A] electric dome! Push the Prism Mirror [P] LEFT until it sits above the open shaft — the Laser [>] bends down into the cage and zaps the Tesla Sentry for 4 Argon Gems!',
      gemsRequired: 8,
      lavaSpeed: 2.0,
      tags: ['Tesla Sentry', 'Prism Mirror', 'Lasers'],
      grid: [
        '##################',
        '#M::*:::::::::::*#',
        '#::###:::::::###:#',
        '#>.............P*#',
        '######::::##.###:#',
        '#*::::*:::#.....*#',
        '#:::O:::::#.A...:#',
        '#::::::::::.....:#',
        '#*::::*:::###:##:#',
        '#:::::######::::X#',
        '##################'
      ]
    },
    {
      id: 51,
      campaignId: 5,
      code: 'STRATUM 5-03',
      name: 'Double Reflection',
      subtitle: 'Align two Crystal Prism Mirrors [P] to guide a single ruby laser around a clockwork corner!',
      tip: 'Use Shift+Dir next to a Prism Mirror [P] to flip its 45° angle, or push it into position to zap the Nitro [B] and Tesla Sentry [A]!',
      gemsRequired: 8,
      lavaSpeed: 2.0,
      tags: ['Prism Mirror', 'Tesla Sentry', 'Lasers', 'Nitro'],
      grid: [
        '####################',
        '#M::*:::::::::::::*#',
        '#::###:..P::::####:#',
        '#>...:...P::::%*B%:#',
        '######:::.:::#%%%%:#',
        '#*:::::::.:::##.A.:#',
        '#:::O::::.::::.....#',
        '#::###:::.::::###::#',
        '#*:::::*:P::::*::::#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 52,
      campaignId: 5,
      code: 'STRATUM 5-04',
      name: 'Foundry Switchgear',
      subtitle: 'Crystal Prism Mirrors [P] also have heavy brass frames that hold down Pressure Switches [S]!',
      tip: 'Push the Prism Mirror [P] onto the Switch [S] to open the Forcefield Gate [G] while simultaneously bending the Laser [>] into the Tesla Sentry [A]!',
      gemsRequired: 9,
      lavaSpeed: 2.0,
      tags: ['Prism Mirror', 'Tesla Sentry', 'Switch & Gate', 'Lasers'],
      grid: [
        '####################',
        '#M::*:::::::::::::*#',
        '#::###:::::::#####:#',
        '#>.....P.S:::G..W.*#',
        '######:##.##:#####:#',
        '#*:::::#...#::::::*#',
        '#:::O::#.A.#:::O:::#',
        '#::::::#...#:::::::#',
        '#*:::::##:##::*:::G#',
        '#:::::########:::#X#',
        '####################'
      ]
    },
    {
      id: 53,
      campaignId: 5,
      code: 'STRATUM 5-05',
      name: 'Arc Furnace',
      subtitle: 'Molten brass and shielded Tesla Sentries [A] guard the lower foundry floor.',
      tip: 'Ordinary boulders won’t crush Tesla Sentries [A]—drop a Nitro Barrel [B] on them or redirect the Laser [v] with a Prism [P]!',
      gemsRequired: 9,
      lavaSpeed: 2.05,
      tags: ['Tesla Sentry', 'Prism Mirror', 'Nitro', 'Lava'],
      grid: [
        '####################',
        '#LLL::M::*::v:::::*#',
        '#LLL:###:##:.:####:#',
        '#*::::*:::::.:B:::*#',
        '######:####:.:####:#',
        '#*:::::#..P.:....A*#',
        '#:::O::#..#.:#####:#',
        '#::::::#..A..#::::*#',
        '#*:::::#######::*:*#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 54,
      campaignId: 5,
      code: 'STRATUM 5-06',
      name: 'Prism Ricochet',
      subtitle: 'Combine Campaign 4 Bounce Pads [U] with Campaign 5 Prism Mirrors [P]!',
      tip: 'Drop the Prism Mirror [P] onto the Bounce Pad [U] so it ricochets sideways into the Laser Beam [>] and zaps the Wisp [W]!',
      gemsRequired: 10,
      lavaSpeed: 2.0,
      tags: ['Prism Mirror', 'Bounce Pad', 'Lasers', 'Wisps'],
      grid: [
        '####################',
        '#M::*:::P:::::::::*#',
        '#::###:#:#:#######:#',
        '#*::::::.::::::::*:#',
        '######::U..:######:#',
        '#>.........:..W...*#',
        '######:####:######:#',
        '#*:::::#..A..#::::*#',
        '#:::O::#.....#::B::#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 55,
      campaignId: 5,
      code: 'STRATUM 5-07',
      name: 'Optical Teleport',
      subtitle: 'Send a Crystal Prism Mirror [P] through a Quantum Warp Pad [T] into the laser gallery!',
      tip: 'Push the Prism [P] onto the Warp Pad [T] to teleport it into the lower laser beam [<], deflecting the beam into the Tesla Sentry [A]!',
      gemsRequired: 10,
      lavaSpeed: 2.0,
      tags: ['Prism Mirror', 'Warp Pad', 'Tesla Sentry', 'Lasers'],
      grid: [
        '####################',
        '#M::*:::P.T.::::::*#',
        '#::###:#####:#####:#',
        '#*:::::*:::::*:::::#',
        '####################',
        '#*:::::..A...:::::*#',
        '#:::O::......::::::#',
        '#::::::..T.....O..<#',
        '#*:::::#####::*::::#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 56,
      campaignId: 5,
      code: 'STRATUM 5-08',
      name: 'Faraday Cage',
      subtitle: 'Two Shielded Tesla Sentries [A] patrol inside a reinforced brass cage.',
      tip: 'Rotate or push the Prism Mirrors [P] to sweep the laser beam through the cage, or use your Bot Superpower [F]!',
      gemsRequired: 11,
      lavaSpeed: 2.0,
      tags: ['Tesla Sentry', 'Prism Mirror', 'Lasers', 'Charges'],
      grid: [
        '####################',
        '#M::*:C:::::::::::*#',
        '#::###:P##::P##:####',
        '#>.....:.:..:.:...<#',
        '######:.:.##:.:#####',
        '#*:::::..A..A..:::*#',
        '#:::O::........::O:#',
        '#::::::########::::#',
        '#*:::::*::::::*::::#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 57,
      campaignId: 5,
      code: 'STRATUM 5-09',
      name: 'Cryo-Optics',
      subtitle: 'Frozen magma and optical beams intersect in the lower clockwork vault.',
      tip: 'Activate the Cryo-Stasis Core [F] to petrify the lava [L] and freeze the Tesla Sentries [A], then align the Prism [P]!',
      gemsRequired: 11,
      lavaSpeed: 1.9,
      tags: ['Prism Mirror', 'Cryo Core', 'Tesla Sentry', 'Lava'],
      grid: [
        '####################',
        '#LLL:F:M::*:::P:::*#',
        '#LLL:###:###:###:###',
        '#*::::*:::::::.:::*#',
        '#>............:...<#',
        '######:######:.:####',
        '#*:::::#..A..:..A.*#',
        '#:::B::#.....:....:#',
        '#*:::::#######::*:*#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 58,
      campaignId: 5,
      code: 'STRATUM 5-10',
      name: 'Brass Pendulum',
      subtitle: 'Falling Prisms, Nitro chains, and Spore Creepers meet in the clockwork shaft.',
      tip: 'Let the Prism [P] drop into the laser line [>] to detonate the Nitro [B] and clear the Cracked Walls [%]!',
      gemsRequired: 12,
      lavaSpeed: 1.9,
      tags: ['Prism Mirror', 'Tesla Sentry', 'Nitro', 'Spore Creeper'],
      grid: [
        '####################',
        '#M::*:::P::::O::::*#',
        '#::###:###::###:####',
        '#*::::::.::::.::::*#',
        '#>......:....:....<#',
        '######:%%%B%%%:#####',
        '#*:::::%.A#..%::::*#',
        '#:::O::%..E..%::O::#',
        '#*:::::%%%*%%%::::*#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 59,
      campaignId: 5,
      code: 'STRATUM 5-11',
      name: 'Grand Orrery',
      subtitle: 'Dual opposing laser emitters converge on the central brass orrery.',
      tip: 'Use the Prisms [P] and Switch [S] to open the Forcefield Gates [G] and overload the Tesla Sentries [A]!',
      gemsRequired: 13,
      lavaSpeed: 1.85,
      tags: ['Prism Mirror', 'Tesla Sentry', 'Lasers', 'Switch & Gate'],
      grid: [
        '######################',
        '#M::*::::::::::O.:S:*#',
        '#::###:P##::P##::###:#',
        '#>.....:.:..:.:..:..<#',
        '######:.:.##:.:##:####',
        '#*:::::..A..W..A..::*#',
        '#:::B::...........:B:#',
        '#::::::###########:::#',
        '#*:::::*::::*::::*::G#',
        '#:::::########::::*#X#',
        '######################'
      ]
    },
    {
      id: 60,
      campaignId: 5,
      code: 'STRATUM 5-12',
      name: 'Dynamo Sovereign',
      subtitle: 'CAMPAIGN 5 FINALE: Breach the Clockwork Citadel guarded by Tesla Sentries [A] and the Core Dynamo [K]!',
      tip: 'Bend the Lasers [>] with Prisms [P], detonate the Nitro Barrels [B], and defeat the Dynamo Boss [K] and Tesla Sentries [A]!',
      gemsRequired: 15,
      lavaSpeed: 1.85,
      tags: ['Core Boss', 'Prism Mirror', 'Tesla Sentry', 'Lasers', 'Nitro', 'Switch & Gate'],
      grid: [
        '######################',
        '#M::*:C::::::B::::::*#',
        '#::###:P##::###::P##:#',
        '#>.....:.:..:.:..:..<#',
        '######:.:.##:.:##:####',
        '#*:::::..A...K...A::*#',
        '#:::O::...........:O:#',
        '#::::::#####:#####:::#',
        '#*:::::*::::F::::*::G#',
        '#:::::########::S:*#X#',
        '######################'
      ]
    },

    // =========================================================================
    // CAMPAIGN 6: SUNKEN ABYSSAL TRENCH (STRATUM 6-01 TO 6-12)
    // =========================================================================
    {
      id: 61,
      campaignId: 6,
      code: 'STRATUM 6-01',
      name: 'Hydro-Thermal Lift',
      subtitle: 'Welcome to the Sunken Abyssal Trench! Hydro-Geyser Vents [V] float Boulders, Gems & Nitro UPWARD against gravity!',
      tip: 'NEW MECHANIC: Push the Boulder [O] into the Hydro-Geyser stream above [V]—it will levitate 4 tiles upward to block the ceiling Laser [>]!',
      gemsRequired: 7,
      lavaSpeed: 2.0,
      tags: ['Geyser Vent', 'Lasers'],
      grid: [
        '##################',
        '#M::::::::::::::*#',
        '#>.......*...*..:#',
        '#::#####:.:::###:#',
        '#*:::::#.:::::::*#',
        '#::::::#.O::::::*#',
        '#:::O::#V:::::O::#',
        '#::#####:::::#####',
        '#*:::::*:::::*:::#',
        '#:::::######::::X#',
        '##################'
      ]
    },
    {
      id: 62,
      campaignId: 6,
      code: 'STRATUM 6-02',
      name: 'Abyssal Burrower',
      subtitle: 'Abyssal Mecha-Anglers [J] have drill-jaws that slowly burrow straight through solid Earth [:] toward you!',
      tip: 'NEW ENEMY: Mecha-Anglers [J] can dig through Earth [:]! Lure the Angler beneath a Boulder [O] and crush it for 5 Argon Gems!',
      gemsRequired: 8,
      lavaSpeed: 2.0,
      tags: ['Abyss Angler', 'Geyser Vent'],
      grid: [
        '##################',
        '#M::*:::O::::O::*#',
        '#::###:###::###::#',
        '#*::::::.::::.::*#',
        '#:::::::.::::.:::#',
        '#:::O::::J:::::::#',
        '#:::::::V::::V:::#',
        '#::#####:::::#####',
        '#*:::::*:::::*:::#',
        '#:::::######::::X#',
        '##################'
      ]
    },
    {
      id: 63,
      campaignId: 6,
      code: 'STRATUM 6-03',
      name: 'Buoyant Payload',
      subtitle: 'Float a volatile Nitro Barrel [B] up a Hydro-Geyser stream [V] into a ceiling laser!',
      tip: 'Push the Nitro Barrel [B] over the Hydro-Geyser Vent [V] so the upward stream lifts it into the Laser Beam [>] and blasts the Cracked Vault [%]!',
      gemsRequired: 8,
      lavaSpeed: 2.0,
      tags: ['Geyser Vent', 'Nitro', 'Lasers'],
      grid: [
        '##################',
        '#M::::::::::::::*#',
        '#>......%*.*%::::#',
        '#::####:%%.%%:####',
        '#*::::#:::.:::::*#',
        '#:::::#::B.:::::*#',
        '#:::O:#:::V:::O::#',
        '#::####::::::#####',
        '#*:::::*::*::::::#',
        '#:::::######::::X#',
        '##################'
      ]
    },
    {
      id: 64,
      campaignId: 6,
      code: 'STRATUM 6-04',
      name: 'Ceiling Switch',
      subtitle: 'How do you weight a Pressure Switch [S] on an elevated ledge? Levitate a Boulder with a Geyser [V]!',
      tip: 'Push the Boulder [O] into the Geyser stream [V], then nudge it onto the upper Switch [S] to open the Forcefield Gate [G]!',
      gemsRequired: 9,
      lavaSpeed: 2.0,
      tags: ['Geyser Vent', 'Switch & Gate', 'Abyss Angler'],
      grid: [
        '####################',
        '#M::*::::.S:::::::*#',
        '#::###:::.###:####:#',
        '#*:::::::.:::::::*:#',
        '#::::::::.:::::::::#',
        '#:::::::OV::::J::::#',
        '#::#####:#####:::::#',
        '#*:::::*:::::*::::G#',
        '#:::O::::::::::O::G#',
        '#:::::########:::#X#',
        '####################'
      ]
    },
    {
      id: 65,
      campaignId: 6,
      code: 'STRATUM 6-05',
      name: 'Trench Predators',
      subtitle: 'Twin Abyssal Mecha-Anglers [J] are burrowing from both flanks!',
      tip: 'Use the ceiling Boulders [O] or Nitro Barrel [B] to crush both burrowing Anglers [J] for 10 Argon Gems!',
      gemsRequired: 10,
      lavaSpeed: 2.0,
      tags: ['Abyss Angler', 'Geyser Vent', 'Nitro'],
      grid: [
        '####################',
        '#M::*:::O::::B::::*#',
        '#::###:###::###:####',
        '#*::::::.::::.::::*#',
        '#:::J::::.::::.::J:#',
        '#::::::::V::::V::::#',
        '#::#####:######:####',
        '#*:::::*::::::*:::*#',
        '#:::O::::::::::O:::#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 66,
      campaignId: 6,
      code: 'STRATUM 6-06',
      name: 'Levitating Prism',
      subtitle: 'Float a 45° Crystal Prism Mirror [P] up a Hydro-Geyser [V] to bend an overhead laser!',
      tip: 'Push the Prism [P] into the Geyser column [V] so it rises into the Laser Beam [>] and deflects it downward into the Tesla Sentry [A]!',
      gemsRequired: 10,
      lavaSpeed: 2.0,
      tags: ['Geyser Vent', 'Prism Mirror', 'Tesla Sentry', 'Lasers'],
      grid: [
        '####################',
        '#M::::::::::::::::*#',
        '#>.......::::::::.:#',
        '#::####:.:::::#..A*#',
        '#*::::#:.:::::#...:#',
        '#:::::#:.P::::#..J:#',
        '#:::O:#:V:::::######',
        '#::####:::::::####*#',
        '#*:::::*::::*:::::*#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 67,
      campaignId: 6,
      code: 'STRATUM 6-07',
      name: 'Thermal Trench',
      subtitle: 'Boiling magma meets deep-sea Hydro-Geysers [V] and Cryo-Stasis Cores [F].',
      tip: 'Trigger the Cryo-Stasis Core [F] to freeze both the magma [L] and the burrowing Angler [J], then drop the Boulder [O]!',
      gemsRequired: 11,
      lavaSpeed: 1.95,
      tags: ['Geyser Vent', 'Abyss Angler', 'Cryo Core', 'Lava'],
      grid: [
        '####################',
        '#LLL:F:M::*:::O:::*#',
        '#LLL:###:###:###:###',
        '#*::::*:::::::.:::*#',
        '######:######:.::###',
        '#*:::::#..J..:V:::*#',
        '#:::O::#.....:######',
        '#::::::#..W..:::::*#',
        '#*:::::#######::*:*#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 68,
      campaignId: 6,
      code: 'STRATUM 6-08',
      name: 'Geyser & Spore',
      subtitle: 'Bounce a Boulder [O] off a Mushroom Pad [U] directly into an upward Hydro-Geyser [V]!',
      tip: 'Drop the Boulder [O] onto the Bounce Pad [U]—it ricochets right into the Geyser stream [V] and floats up to the Switch [S]!',
      gemsRequired: 11,
      lavaSpeed: 2.0,
      tags: ['Geyser Vent', 'Bounce Pad', 'Switch & Gate', 'Abyss Angler'],
      grid: [
        '####################',
        '#M::*:::O::S::::::*#',
        '#::###:#:#..##:###:#',
        '#*::::::.::.:::::*:#',
        '######::U..V:#####:#',
        '#*:::::#####:#..J.:#',
        '#:::O::::::::#....:#',
        '#::###:::::::#####:#',
        '#*:::::*:::*::::::G#',
        '#:::::########:::#X#',
        '####################'
      ]
    },
    {
      id: 69,
      campaignId: 6,
      code: 'STRATUM 6-09',
      name: 'Hadal Warp Stream',
      subtitle: 'Levitate a Nitro Barrel [B] into a ceiling Warp Pad [T] to bomb the sealed abyssal chamber!',
      tip: 'Push the Nitro Barrel [B] into the Geyser [V] so it floats up into the Warp Pad [T] and teleports above the Angler [J]!',
      gemsRequired: 12,
      lavaSpeed: 2.0,
      tags: ['Geyser Vent', 'Warp Pad', 'Abyss Angler', 'Nitro'],
      grid: [
        '####################',
        '#M::*::::T::::::::*#',
        '#::###::.:########:#',
        '#*::::::.::#..T...*#',
        '#:::::::.::#......:#',
        '#::::::B.::#..J...:#',
        '#:::O::#V::#......:#',
        '#::########:######:#',
        '#*:::::*::::*:::::*#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 70,
      campaignId: 6,
      code: 'STRATUM 6-10',
      name: 'Benthic Crush',
      subtitle: 'Three Mecha-Anglers [J] and a Plasma Wisp [W] prowl the benthic sediment.',
      tip: 'Use the Seismic Charge [C], Nitro [B], and Geyser streams [V] to crush the Anglers and Wisp for a massive gem harvest!',
      gemsRequired: 12,
      lavaSpeed: 1.9,
      tags: ['Abyss Angler', 'Geyser Vent', 'Wisps', 'Charges'],
      grid: [
        '####################',
        '#M::*:C:O::::B::::*#',
        '#::###:###::###:####',
        '#*::::::.::::.::::*#',
        '#:::J::::.::::.::J:#',
        '#::::::::V::::V::::#',
        '#::#####:######:####',
        '#*:::::#...W..#:::*#',
        '#:::O::#..J...#::O:#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 71,
      campaignId: 6,
      code: 'STRATUM 6-11',
      name: 'Mariana Protocol',
      subtitle: 'High-pressure magma, crossfire lasers, and burrowing Anglers [J] in the deepest trench.',
      tip: 'Freeze the magma with [F], float the Prism [P] up the Geyser [V] to deflect the Laser [>], and open the Gate [G]!',
      gemsRequired: 13,
      lavaSpeed: 1.85,
      tags: ['Geyser Vent', 'Abyss Angler', 'Prism Mirror', 'Cryo Core', 'Switch & Gate'],
      grid: [
        '######################',
        '#LLL:F:M::*::::S::::*#',
        '#LLL:###:###::.##:####',
        '#>........::::.:::::*#',
        '######:::.::::.::#####',
        '#*::::::P.:::O.::..J*#',
        '#:::B:::#V:::#V::...:#',
        '#:::::::#####:######:#',
        '#*:::::*::::J::::*::G#',
        '#:::::########::::*#X#',
        '######################'
      ]
    },
    {
      id: 72,
      campaignId: 6,
      code: 'STRATUM 6-12',
      name: 'Leviathan of the Trench',
      subtitle: 'CAMPAIGN 6 FINALE: Confront the Trench Leviathan Mech [K] and its Abyssal Angler [J] vanguard!',
      tip: 'Use the Hydro-Geysers [V], Nitro Barrels [B], and Boulders [O] to crush the Anglers [J] and strike the Leviathan Boss [K] 3 times!',
      gemsRequired: 15,
      lavaSpeed: 1.85,
      tags: ['Core Boss', 'Geyser Vent', 'Abyss Angler', 'Nitro', 'Cryo Core', 'Switch & Gate'],
      grid: [
        '######################',
        '#M::*:C:O::::B::::O:*#',
        '#::###:###::###::###:#',
        '#*::::::.::::.::::.:*#',
        '#:::J::::.::::.::::J:#',
        '#::::::::V:...K...:V:#',
        '#::#####:...........:#',
        '#*:::::#:#####:#####:#',
        '#:::O::*::::F::::*::G#',
        '#:::::########::S:*#X#',
        '######################'
      ]
    },

    // =========================================================================
    // CAMPAIGN 7: ASTRAL VOID SINGULARITY (STRATUM 7-01 TO 7-12)
    // =========================================================================
    {
      id: 73,
      campaignId: 7,
      code: 'STRATUM 7-01',
      name: 'Phase Shift Horizon',
      subtitle: 'Welcome to the Astral Void! Quantum Phase-Shift Blocks [Z] alternate between SOLID WALL and OPEN SPACE every 3.2s!',
      tip: 'NEW MECHANIC: Quantum Phase Blocks [Z] hold up ceiling Boulders [O] while solid, then phase open every 3.2s (or stay open while a Switch [S] is weighted)! Time your dash!',
      gemsRequired: 8,
      lavaSpeed: 2.0,
      tags: ['Phase Block', 'Switch & Gate'],
      grid: [
        '##################',
        '#M::*:::O::::O::*#',
        '#::###:#Z#::#Z#::#',
        '#*::::::.::::.::*#',
        '#:::::::.::::.:::#',
        '#::#####Z####Z####',
        '#*:::::*:::::*::*#',
        '#:::O:::::S::::O:#',
        '#*:::::######:::G#',
        '#:::::######:::#X#',
        '##################'
      ]
    },
    {
      id: 74,
      campaignId: 7,
      code: 'STRATUM 7-02',
      name: 'Astral Phantom',
      subtitle: 'Void Wraiths [Q] stalk the nebula and can quantum-blink 2 tiles across 1-tile walls every 2.4s!',
      tip: 'NEW ENEMY: Void Wraiths [Q] can teleport across thin 1-tile walls! Lure the Wraith beneath a Phase-Block Boulder [O]—crushing it bursts into 9 Argon Gems!',
      gemsRequired: 9,
      lavaSpeed: 2.0,
      tags: ['Void Wraith', 'Phase Block'],
      grid: [
        '##################',
        '#M::*:::O::::O::*#',
        '#::###:#Z#::#Z#::#',
        '#*:::::#.::::.#:*#',
        '#::::::#......#::#',
        '#:::O::#..Q...#::#',
        '#::::::#......#::#',
        '#::#####::::::####',
        '#*:::::*::::*::::#',
        '#:::::######::::X#',
        '##################'
      ]
    },
    {
      id: 75,
      campaignId: 7,
      code: 'STRATUM 7-03',
      name: 'Pulsar Shutter',
      subtitle: 'Quantum Phase Blocks [Z] periodically shutter ruby laser beams on and off!',
      tip: 'Wait for the Phase Block [Z] to materialize and block the Laser Beam [>], or push the Prism [P] while the beam is shuttered!',
      gemsRequired: 9,
      lavaSpeed: 2.0,
      tags: ['Phase Block', 'Prism Mirror', 'Lasers', 'Nitro'],
      grid: [
        '####################',
        '#M::*:::::::::::::*#',
        '#::###:::%*B*%:::::#',
        '#*:::::::%%%%%::::*#',
        '#>....Z...P......*:#',
        '######:###########:#',
        '#*:::::#.....#::::*#',
        '#:::O:::..Q..#::O::#',
        '#*:::::#.....#:::::#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 76,
      campaignId: 7,
      code: 'STRATUM 7-04',
      name: 'Magma Lock',
      subtitle: 'Phase Blocks [Z] hold back a pressurized ceiling reservoir of molten star-magma [L]!',
      tip: 'Grab the Cryo-Stasis Core [F] to petrify the magma reservoir [L] before the Phase Blocks [Z] cycle open!',
      gemsRequired: 10,
      lavaSpeed: 1.9,
      tags: ['Phase Block', 'Lava', 'Cryo Core', 'Void Wraith'],
      grid: [
        '####################',
        '#LLLLL:M::*:::O:::*#',
        '#ZZZZZ:###:###:###:#',
        '#*::F:*:::::::.:::*#',
        '######:######:Z:####',
        '#*:::::#.....:....*#',
        '#:::O::#..Q..:..B::#',
        '#::::::#.....:..:.:#',
        '#*:::::#######::*:*#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 77,
      campaignId: 7,
      code: 'STRATUM 7-05',
      name: 'Singularity Bounce',
      subtitle: 'Phase Blocks [Z] release timed Boulders [O] onto Bounce Mushroom Pads [U]!',
      tip: 'When the Phase Block [Z] opens, the Boulder [O] drops onto the Bounce Pad [U] and ricochets sideways to crush the Void Wraith [Q]!',
      gemsRequired: 10,
      lavaSpeed: 2.0,
      tags: ['Phase Block', 'Bounce Pad', 'Void Wraith'],
      grid: [
        '####################',
        '#M::*:::O:::::::::*#',
        '#::###:#Z#:#######:#',
        '#*::::::.::::::::*:#',
        '######::U..:######:#',
        '#*:::::###:.::::::*#',
        '#:::O::::::..Q....:#',
        '#::###:::::.......:#',
        '#*:::::*:::#######:#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 78,
      campaignId: 7,
      code: 'STRATUM 7-06',
      name: 'Zero-G Phase Column',
      subtitle: 'Hydro-Geysers [V] push Boulders upward through cycling Quantum Phase Blocks [Z]!',
      tip: 'Push the Nitro Barrel [B] into the Geyser stream [V]—as soon as the Phase Block [Z] opens, it floats up into the Laser [>]!',
      gemsRequired: 11,
      lavaSpeed: 2.0,
      tags: ['Phase Block', 'Geyser Vent', 'Nitro', 'Lasers'],
      grid: [
        '####################',
        '#M::::::::::::::::*#',
        '#>......%*.*%:::::*#',
        '#::####:%%Z%%:####:#',
        '#*::::#:::.:::::::*#',
        '#:::::#::B.::..Q..:#',
        '#:::O:#:::V::.....*#',
        '#::####::::::#####:#',
        '#*:::::*::*:::::::*#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 79,
      campaignId: 7,
      code: 'STRATUM 7-07',
      name: 'Twin Nebula Wraiths',
      subtitle: 'Two Void Wraiths [Q] phase across the central monoliths toward your mining rig.',
      tip: 'Weight the Switch [S] or wait for the Phase Blocks [Z] to open, dropping ceiling Boulders [O] onto both Wraiths [Q]!',
      gemsRequired: 12,
      lavaSpeed: 2.0,
      tags: ['Void Wraith', 'Phase Block', 'Switch & Gate'],
      grid: [
        '####################',
        '#M::*:::O::::O::::*#',
        '#::###:#Z#::#Z#:####',
        '#*:::#::.::::.::#:*#',
        '#::::#..Q....Q..#::#',
        '#::S.#..........#::#',
        '#::::####::::####::#',
        '#*::::::*::::*::::G#',
        '#:::O::::::::::O::G#',
        '#:::::########:::#X#',
        '####################'
      ]
    },
    {
      id: 80,
      campaignId: 7,
      code: 'STRATUM 7-08',
      name: 'Quantum Entanglement',
      subtitle: 'Teleport Nitro through Warp Pads [T] synced with Quantum Phase Blocks [Z]!',
      tip: 'Push the Nitro Barrel [B] into the Warp Pad [T] to drop it onto the Tesla Sentry [A] and Void Wraith [Q]!',
      gemsRequired: 12,
      lavaSpeed: 1.95,
      tags: ['Phase Block', 'Warp Pad', 'Tesla Sentry', 'Nitro'],
      grid: [
        '####################',
        '#M::*:::B.T.::::::*#',
        '#::###:#####:#####:#',
        '#*:::::*:::::*:::::#',
        '#########Z##########',
        '#*:::::..T...:::::*#',
        '#:::O::..A...::O:::#',
        '#::::::..Q...::::::#',
        '#*:::::#####::*::::#',
        '#:::::########::::X#',
        '####################'
      ]
    },
    {
      id: 81,
      campaignId: 7,
      code: 'STRATUM 7-09',
      name: 'All-Faction Convergence',
      subtitle: 'Spore Creepers [E], Tesla Sentries [A], Abyssal Anglers [J], and Void Wraiths [Q] in one sector!',
      tip: 'Use the Prism Mirror [P] to sweep the Laser [>] across the Tesla Sentry [A], and drop Boulders [O] on the Angler [J] and Wraith [Q]!',
      gemsRequired: 13,
      lavaSpeed: 1.9,
      tags: ['Void Wraith', 'Abyss Angler', 'Tesla Sentry', 'Spore Creeper', 'Prism Mirror'],
      grid: [
        '######################',
        '#M::*:C:::::::::::::*#',
        '#::###:#ZO#:#ZB#:#ZO##',
        '#>.....:.P..:.:..:.:*#',
        '######:.:.##:.:##:####',
        '#*:::::..A...J...Q::*#',
        '#:::O::...........:O:#',
        '#::::::#####.E.####::#',
        '#*:::::*::::...:::*::#',
        '#:::::########::::*:X#',
        '######################'
      ]
    },
    {
      id: 82,
      campaignId: 7,
      code: 'STRATUM 7-10',
      name: 'Starlight Prism Matrix',
      subtitle: 'Phase Blocks [Z] and Crystal Prisms [P] control a dual-beam laser matrix.',
      tip: 'Align the Prisms [P] to detonate the Nitro Barrels [B] and banish the Void Wraiths [Q]!',
      gemsRequired: 14,
      lavaSpeed: 1.85,
      tags: ['Phase Block', 'Prism Mirror', 'Void Wraith', 'Lasers', 'Nitro', 'Switch & Gate'],
      grid: [
        '######################',
        '#M::*::::::::::O.:S:*#',
        '#::###:ZP#::ZP#::###:#',
        '#>.....:.:..:.:..:..<#',
        '######:.:.##:.:##:####',
        '#*:::::..Q..B..Q..::*#',
        '#:::O::.....:.....:O:#',
        '#::::::###########:::#',
        '#*:::::*::::*::::*::G#',
        '#:::::########::::*#X#',
        '######################'
      ]
    },
    {
      id: 83,
      campaignId: 7,
      code: 'STRATUM 7-11',
      name: 'Event Horizon Gauntlet',
      subtitle: 'The penultimate cosmic trial: every prop from all 7 Campaigns in a single chamber!',
      tip: 'Combine the Cryo Core [F], Bounce Pad [U], Prism [P], Geyser [V], Warp Pad [T], and Phase Blocks [Z] to unlock the Gate [G]!',
      gemsRequired: 15,
      lavaSpeed: 1.8,
      tags: ['Phase Block', 'Geyser Vent', 'Prism Mirror', 'Bounce Pad', 'Warp Pad', 'Cryo Core', 'Switch & Gate'],
      grid: [
        '######################',
        '#LLL:F:M::*:::O:::::*#',
        '#LLL:###:###:#Z#:#####',
        '#*::::*:::::::.:::::*#',
        '######:#.####:U..T:###',
        '#>.....P.::::#####::*#',
        '#:::B:::V::::#..T..::#',
        '#::::::#####:#..Q..::#',
        '#*:::::*::S::#.....:G#',
        '#:::::########::::*#X#',
        '######################'
      ]
    },
    {
      id: 84,
      campaignId: 7,
      code: 'STRATUM 7-12',
      name: 'The Astral Singularity',
      subtitle: 'ULTIMATE 84-LEVEL GRAND FINALE: Defeat the 5-HP Astral Emperor Boss [K] and its Void Wraith [Q] guard!',
      tip: 'ULTIMATE BOSS BATTLE: The Astral Emperor [K] has 5 Armor HP! Drop Phase-Block Boulders [O], detonate Nitro [B] & Charges [C], redirect Lasers with Prisms [P], or unleash your Bot Superpower [F] 5 times to claim total victory!',
      gemsRequired: 18,
      lavaSpeed: 1.8,
      tags: ['Core Boss', 'Phase Block', 'Void Wraith', 'Prism Mirror', 'Geyser Vent', 'Nitro', 'Switch & Gate'],
      grid: [
        '######################',
        '#LLL:F:M::*:C:B:::T:*#',
        '#LLL:###:###:#Z#:###:#',
        '#*::::*.:#O:::B:::O#:#',
        '######:#:#Z###Z###Z#:#',
        '#*::C#:#:#..Q...A..#:#',
        '#>..P::#:#....K....#:#',
        '#:O..#:#:#.........#:#',
        '#::V:#:#:#####:#######',
        '#..T.#:*::::S:###LLLL#',
        '#::*:::::*::::*GFLL*X#',
        '######################'
      ]
    }
  ];

  const CAMPAIGNS = [
    {
      id: 1,
      title: 'Campaign 1: Deep Core Awakening',
      shortTitle: 'C1: Awakening',
      subtitle: 'Terracotta Strata • Standard Progression (12 Levels)',
      badge: 'STANDARD • 12 LEVELS',
      musicTrack: 0
    },
    {
      id: 2,
      title: 'Campaign 2: Quantum Cobalt Vaults',
      shortTitle: 'C2: Cobalt Vaults',
      subtitle: 'Cobalt Cryo-Strata • Quantum Warp Pads [T] (12 Levels)',
      badge: 'WARP PADS • 12 LEVELS',
      musicTrack: 2
    },
    {
      id: 3,
      title: 'Campaign 3: Obsidian Inferno',
      shortTitle: 'C3: Obsidian Inferno',
      subtitle: 'Volcanic Basalt Core • Cryo-Cores [F] & Core Emperor [K] (12 Levels)',
      badge: 'CRYO & BOSS • 12 LEVELS',
      musicTrack: 1
    },
    {
      id: 4,
      title: 'Campaign 4: Bio-Spore Abyss',
      shortTitle: 'C4: Bio-Spore Abyss',
      subtitle: 'Bioluminescent Emerald • Bounce Pads [U] & Spore Creepers [E] (12 Levels)',
      badge: 'BOUNCE PADS • 12 LEVELS',
      musicTrack: 0
    },
    {
      id: 5,
      title: 'Campaign 5: Clockwork Prism Foundry',
      shortTitle: 'C5: Prism Foundry',
      subtitle: 'Golden Brass Foundry • Prism Mirrors [P] & Tesla Sentries [A] (12 Levels)',
      badge: 'LASER PRISMS • 12 LEVELS',
      musicTrack: 2
    },
    {
      id: 6,
      title: 'Campaign 6: Sunken Abyssal Trench',
      shortTitle: 'C6: Abyssal Trench',
      subtitle: 'Deep-Sea Trench • Hydro-Geysers [V] & Mecha-Anglers [J] (12 Levels)',
      badge: 'HYDRO-GEYSERS • 12 LEVELS',
      musicTrack: 1
    },
    {
      id: 7,
      title: 'Campaign 7: Astral Void Singularity',
      shortTitle: 'C7: Astral Void',
      subtitle: 'Cosmic Nebula • Phase Blocks [Z], Void Wraiths [Q] & 5-HP Emperor [K] (12 Levels)',
      badge: 'GRAND FINALE • 12 LEVELS',
      musicTrack: 2
    }
  ];

  // Ensure every level has campaignId and area/boss-adjusted parTime
  CAMPAIGN_LEVELS.forEach(l => {
    if (!l.campaignId) l.campaignId = 1;
    if (!l.parTime) {
      const areaBonus =
        l.grid && l.grid[0] ? Math.max(0, Math.round((l.grid.length * l.grid[0].length - 176) * 0.12)) : 0;
      const hasBoss = Array.isArray(l.grid) && l.grid.some(r => r.includes('K'));
      l.parTime = 26 + (Number(l.gemsRequired) || 6) * 3 + areaBonus + (hasBoss ? 25 : 0);
    }
  });

  // Helper to clone a level cleanly
  function cloneLevel(lvl) {
    return JSON.parse(JSON.stringify(lvl));
  }

  // Validate a level grid (rectangular non-empty string array, 3..32 rows/cols)
  function isValidGrid(grid) {
    if (!Array.isArray(grid) || grid.length < 3 || grid.length > 32) return false;
    const width = typeof grid[0] === 'string' ? grid[0].length : 0;
    if (width < 3 || width > 32) return false;
    for (let y = 0; y < grid.length; y++) {
      if (typeof grid[y] !== 'string' || grid[y].length !== width) return false;
    }
    return true;
  }

  function normalizeImportedLevel(raw) {
    if (!raw || typeof raw !== 'object') return null;
    const grid = Array.isArray(raw.grid) ? raw.grid : raw.m;
    if (!isValidGrid(grid)) return null;
    const rawGems = raw.gemsRequired !== undefined ? raw.gemsRequired : raw.g;
    const parsedGems = Number(rawGems);
    const gemsRequired = Number.isFinite(parsedGems) ? Math.max(0, Math.min(99, Math.floor(parsedGems))) : 5;
    const rawLava = raw.lavaSpeed !== undefined ? raw.lavaSpeed : raw.l;
    const parsedLava = Number(rawLava);
    const lavaSpeed = Number.isFinite(parsedLava) ? Math.max(0.35, Math.min(10, parsedLava)) : 2.0;
    const name = String(raw.name || raw.n || 'Shared Mine').slice(0, 60);
    const subtitle = String(raw.subtitle || raw.s || 'Custom shared level').slice(0, 180);
    const tip = String(raw.tip || raw.t || 'Collect enough Argon Gems to unseal the exit and escape!').slice(0, 240);
    const parsedCampaign = Number(raw.campaignId || raw.c);
    const campaignId = Number.isFinite(parsedCampaign) && parsedCampaign >= 1 && parsedCampaign <= 7 ? parsedCampaign : 1;

    return {
      id: Date.now() + Math.floor(Math.random() * 1000),
      campaignId,
      code: 'SHARED',
      name,
      subtitle,
      tip,
      gemsRequired,
      lavaSpeed,
      tags: Array.isArray(raw.tags) ? raw.tags.map(t => String(t).slice(0, 24)) : ['Custom'],
      grid: grid.slice(),
      isCustom: true
    };
  }

  // Custom levels storage in localStorage
  const STORAGE_KEY_CUSTOM = 'argon_miners_custom_levels_v1';

  function getCustomLevels() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_CUSTOM);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.filter(l => l && isValidGrid(l.grid)) : [];
    } catch (e) {
      return [];
    }
  }

  function saveCustomLevel(levelObj) {
    const list = getCustomLevels();
    // Match by id first so renaming updates in place and new "Custom Cavern" drafts don't silently overwrite existing saves
    const existingIdx = levelObj.id ? list.findIndex(l => l.id === levelObj.id) : -1;
    const copy = cloneLevel(levelObj);
    copy.isCustom = true;
    copy.id = existingIdx >= 0 ? list[existingIdx].id : Date.now() + Math.floor(Math.random() * 1000);
    copy.code = 'WORKSHOP';
    if (existingIdx >= 0) {
      list[existingIdx] = copy;
    } else {
      list.push(copy);
    }
    try {
      localStorage.setItem(STORAGE_KEY_CUSTOM, JSON.stringify(list));
    } catch (e) {
      copy._storageError = true;
    }
    return copy;
  }

  function deleteCustomLevel(id) {
    const list = getCustomLevels().filter(l => l.id !== id);
    try {
      localStorage.setItem(STORAGE_KEY_CUSTOM, JSON.stringify(list));
    } catch (e) {}
  }

  function encodeLevelToHash(levelObj) {
    try {
      const minObj = {
        n: levelObj.name || 'Custom Mine',
        g: levelObj.gemsRequired !== undefined ? Number(levelObj.gemsRequired) : 5,
        l: levelObj.lavaSpeed || 2.0,
        c: levelObj.campaignId || 1,
        m: levelObj.grid
      };
      if (levelObj.subtitle) minObj.s = levelObj.subtitle;
      if (levelObj.tip) minObj.t = levelObj.tip;
      const json = JSON.stringify(minObj);
      return btoa(encodeURIComponent(json));
    } catch (e) {
      return '';
    }
  }

  function decodeLevelFromHash(str) {
    try {
      if (typeof str !== 'string') return null;
      let clean = str.trim();
      // Support pasting full shareable URLs (https://.../#level=...) as well as raw hashes or JSON
      const hashIdx = clean.indexOf('#level=');
      if (hashIdx >= 0) {
        clean = clean.slice(hashIdx + '#level='.length);
      } else {
        clean = clean.replace(/^#?level=/, '');
      }
      if (!clean) return null;
      if (clean.startsWith('{')) {
        const parsed = JSON.parse(clean);
        return normalizeImportedLevel(parsed);
      }
      const json = decodeURIComponent(atob(clean));
      const parsed = JSON.parse(json);
      return normalizeImportedLevel(parsed);
    } catch (e) {
      return null;
    }
  }

  window.ArgonLevels = {
    CAMPAIGNS,
    CAMPAIGN_LEVELS,
    cloneLevel,
    isValidGrid,
    normalizeImportedLevel,
    getCustomLevels,
    saveCustomLevel,
    deleteCustomLevel,
    encodeLevelToHash,
    decodeLevelFromHash
  };
})();
