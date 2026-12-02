### 1.7.0
* Support for Foundry V14 (V14 only, use 1.6.1 for V12)
* Compendium packs migrated to LevelDB, sources kept in src/packs
* Dialogs migrated to DialogV2
* Chat output now follows the selected message mode
* Zone dice numbers are now readable (white with black outline) instead of blending into the die color
* "Hide Zone Dice" is now a chat message whispered to yourself, so it also shows in notifications and popout chat

### 1.6.1
* Proper support for Foundry V12

### 1.6.0
* Support for Foundry V12

### 1.5.0
* Support for Foundry V11

### 1.4.0
* Support for Foundry V10 (retrocompatible)

### 1.3.0
* Added Descriptors in the zone generator (as it always should have been)
* Simplified some text styles
* Fixed a bug where decoration message headers were publicly visible

### 1.2.2
* Zone Generator now allows selecting dice type (d2, d4, d10, etc)

### 1.2.1
* Tweaked "Simple" Zone Generation random odds
* Camera will automatically zoom out for matching the best position for 3D dice roll area
* Freehand drawing mode will be selected by default on zone generation if no other drawing tool is currently selected
* Added None as option to random tables
* Fixed a few wrong text labels

### 1.2.0
* Can now select random range (with new options simple, complex, cluttered) for zones layout in zone generator
* Use dropdowns for random table selection in decorations
* Fixed a bug with random decorators
* Adjusted 3D dice size based on the scene canvas size
* Tables and Macros are by default private to GM

### 1.1.5
* Fixed a bug where dice colors were all same color in some systems (Thanks jamomancer for reporting it and JDW for helping!)

### 1.1.4
* Terrain Decorator now allows random tables for descriptors
* Terrain Decorator now allows customization of decorations to generate (one, simple, medium, complex)
* Terrain Decorator now opens a dialog that lets user pick a specific hazard type. This is meant for hazard zones that are clarified later.
* Improved overall chat messages

### 1.1.3
* Support for V9
* Distraction type now only shows on distraction decorators
* Fixed an issue with transient message in floating chat windows
* Messages should be GM only if the chat is configured as non-public

### 1.1.2
* Fixed chat not scrolling to bottom when zone generator adds the clear button

### 1.1.1
* Fixed wrong jquery selectors

### 1.1.0
* Clear previous zone rolls if macro is triggered again
* Reduced canvas for 3D dice on Zone Generation rolls
* Increased power of dice rolls for more diverse zone generation
* Fixed various synchronization issues
* Concentrated Zone Size messages
* Fixed unreadable yellow text color of zone 6
* Use transient ChatMessages to avoid spamming the chat log with clear buttons

### 1.0.1
* Cleaned up old code
* Improved compatibility with floating windows and Minimal UI

### 1.0.0
* Initial Release
