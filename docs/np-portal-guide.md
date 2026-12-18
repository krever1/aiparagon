# Care portal guide (Spectrum Care Advisory OS)
Reflects v12.55 (Dec 2, 2026), with the face sheet and the Nurse and Administrator access levels as of v12.73, the MAR as of v12.74, the face sheet's details as of v12.75 (Dec 15, 2026), the SIR as the incident form as of v12.76 and the Weekly Resident Accountability sheet as of v12.77 (Dec 16, 2026); the parts written earlier reflect v12.41 (Nov 3, 2026). For build history, open items and backend notes, see CLAUDE.md section 2.

This guide says what each page of the care portal is for and how to do things in it. It is written for the AI Paragon team and for np-bot, which answers the team's questions in Slack.

How to read it:

- "A > B > C" means click A, then B, then C.
- Button names are written as they appear on screen, without their leading icons. On screen most start with a symbol such as ＋, ✎, ⇧ or ⚙, so "Add client" on screen is "＋ Add client".
- "The gear" is the round button at the top right of a page header. On most pages it is **Customize layout** (it turns on edit mode for that page). On Home it opens **Customize your home page**, and on Calendar it opens **Calendar settings**.
- "The ⋯ button" is the three-dot menu at the end of a row.

---

## 1. Overview

### What it is

Spectrum Care Advisory OS is a web portal for care agencies: residential homes, day programs and supported living. It runs in the browser at np.aiparagonconsulting.com, on a computer, tablet or phone. There is no app to install.

The portal calls each agency a **team**. Each team has its own private workspace with its own clients, staff, documents and settings. Nobody outside the team sees any of it.

Clients are identified by their **UCI**, the 7-digit client ID from the regional center. Client names are kept out of anything shared or sent outside (see section 4).

### The three roles

**Director.** Runs the team and can change everything: clients, staff, shifts, templates, binders, settings and who can sign in.

- Menu: Today (Home, Tasks, Calendar), Care (Clients, Staff, Training & onboarding, Safety log, Accountability), Records (Documents, Templates), Setup (Directory, Change log).

**Staff** (care staff, DSPs, house leads). Sees their own shift, their own tasks and the clients the director gave them access to.

- Menu: Today (My shift, My tasks, Calendar), Care (Clients, Safety log, Accountability).

**Access levels (v12.73).** On top of the two sign-in roles a director can make someone a **Nurse** or an **Administrator** (Access level, on Add staff and a staff page). A Nurse signs in as staff, with staff access (each client's **Medical binder** included, as for all staff). An Administrator is a director: their invite gives director access. The Staff roster has an **Access** column (Staff, Nurse, Administrator).

**Family.** Sees one client only: appointments, documents shared with them, and messages.

- Menu: Overview, Appointments, Documents, Messages.
- Family members do not have their own sign-in in this pilot. The family view is a preview: a director opens it with Switch view, and the demo view has it with sample data. An invite always makes someone a director or staff member.

**Who sees what.** Each team's records are its own: nobody in another team can see or change them, and a new team starts empty. Inside a team the shared work (clients, tasks, calendar, incidents, logs, documents) is everyone's, so what a director adds reaches the staff and what staff add reaches the director (after a reload; messages arrive on their own). Some things are each person's, and the database keeps them that way, not just the screens: a conversation is seen by the people in it (and the directors), a notice by the person or house it is for (and the directors), and certifications, the signed agreement and sign-in records by their owner (and the directors). Only directors add or remove clients, change shifts, invite people or clear the change log.

Outside the menu, everyone has:

- the top bar: search, Help and support, Messages (envelope), Notifications (bell) and Ask Spectrum
- their name card at the bottom of the sidebar, which opens their profile and Account settings

On a phone the sidebar is behind the menu button (☰) at the top left.

### How people get in

**A new team signs up.** On the sign-in page, "Get your team started" (top right) opens **Set up a new team**. The director enters Team name, Your name, Your role, Work email and a password and clicks **Create team account**. A password needs at least 8 characters, an uppercase letter, a lowercase letter, a number and a special character (like ! ? # @ or $); a checklist under the box ticks each one as it is typed, and the same rules apply when joining from an invite, resetting a password and changing it. If asked to confirm their email first, they confirm it and sign in to finish. Then come the setup questions and the pilot agreement. A new team starts in Development, with no sample records. AI Paragon checks every new team before it can use the portal: after the pilot agreement the director sees "Your team is waiting for approval" in place of the dashboard, with Check again and Sign out, and AI Paragon gets an email about the team. Once it is approved, the page opens the dashboard by itself and the director gets an email. A team AI Paragon turns down sees "This team wasn’t approved". Staff invited to a team that is already approved go straight in. Instead of a password the director can fill in the three boxes and click **Continue with Google**, which signs them in with that Google account.

**Staff and other directors join from an invite.** The emailed link opens a page titled "Join <team name>" with their email filled in. They choose a password (or type their existing one) and click **Join <team name>**. They land with the role the invite gave them. A link works once, only for the email it was sent to, and expires after 14 days. They can also click **Continue with Google**, but only with the Google account for the address the invite was sent to; another account is turned away with the right address named.

**Everyone else signs in** with Work email and Password, then **Sign in**. "Remember my email on this device" is ticked by default; untick it on a shared computer. "Forgot password?" is next to the Password label. **Continue with Google** (under Sign in) signs in with a Google account instead: someone who already has a login with that email lands in their own team, the same login. A Google account with no portal login is told to start a team or open their invite link. After Google (and after Sign in) the card says “Signing you in…” until the dashboard opens, which can take several seconds; there is no need to click again or reload.

The first time each person signs in they must accept the **Pilot Dashboard Agreement**. The director who set up the team signs for the team; people invited later accept it as users. The dashboard does not open until it is accepted.

### The demo view

The portal address with `?demo=1` at the end opens a separate demo dashboard with sample data. There is no sign-in and no agreement, and nothing done there is saved: every visit starts from the original sample data. A brown banner marks it as a demonstration view.

Directors open it from Account settings > Demonstration view > "Open the demo dashboard with sample data" (a new tab; the real workspace is untouched). Inside the demo view, Account settings > Switch view also shows the staff and family views.

### Demo vs. Development

A team setting in Account settings, card **Demo vs. Development**. Only a director can change it.

- **Demo** shows sample clients, staff, shifts, tasks and messages on every page, for showing people how the portal works. A brown banner on every page says "Demo mode: the clients, staff and records here are sample data, not real." Directors get a "Switch to Development" link in the banner.
- **Development** shows only the team's real records. Use it once real work starts.

Switching changes what everyone on the team sees. Nothing is deleted either way. Demo mode lives inside the team's real workspace; the demo view is a separate throwaway copy.

### Previewing other roles (Switch view)

Account settings > Switch view > Switch view opens "Choose a view" with three cards: Director, Care staff, Family member. Nothing is saved in someone else's name while previewing: what would be done as that person (adding a task to their list, sending a message, an acknowledgement, training) says "You are previewing..." and stops. Anything else you change while previewing, such as a progress note, is saved under your own name. Use Switch view again to return.

---

## 2. The pages

Pages are in menu order. Pages outside the menu come after.

### Home (staff: My shift; family: Overview)

A greeting with the date and time, a one-line summary ("N items need your attention today" or "Nothing needs you right now"), up to four number tiles, today's schedule and a set of sections. Each person sets up their own (see Customize your home page).

- Header buttons: **Add appointment** (not family), **Add shift** (director), **Show me around** (a guided tour), and the gear.
- An **Ask Spectrum** chip under the summary asks a ready question, such as "Summarize today for me" or "What do I need to do this shift?".
- Sections: Needs your attention, This week's progress, Who's working, Coming up, Ask Spectrum. Staff also have Your tasks and Your training. Family have Needs your attention, Coming up and Ask Spectrum.
- Today's schedule is a List (with a Now line), a Timeline (one line each for appointments, shifts, meetings and events, reminders, and Google Calendar when there is something on it) or a Month. It shows everything on the calendars shown; there are no kind buttons above it.
- Over the schedule, once Google is connected, a **View** bar: **All**, **Portal** (the team's calendars only) and one button per Google account the person connected (named by its address, or the name they gave it; with one account it just says **Google**). One click switches what the home page and the Calendar page show. Each page opens on **All** every time; a view picked holds while you stay on it.
- Under it, **calendar chips**: one per calendar the person can see in that view (the team's Company calendar, their own calendar, and their Google calendars). Click a chip to hide or show that calendar: a calendar shown has a ring around it, a hidden one stays listed, greyed out, with **Show all**. Hovering a Google calendar's chip names its Google account. In **All** with two or more Google accounts the chips are grouped (Portal, then each account, whose own calendar reads "Main calendar"), and clicking a group's name hides or shows all of its calendars at once. The choices are per person and the same on the Calendar page. **＋** (Add calendar) opens a short menu: Add a Google calendar (by its ID), Link another Google account, Connect Google Calendar (when it isn't), and for directors Create a portal calendar.
- The schedule, Next up, Coming up, the Month and the tiles follow the view and the chips, and show the person's Google events (only to them), each marked with its calendar. A Google event opens in Google Calendar (one on the main Google account's calendar can also be edited from the Calendar page). The "Appointments today" tile counts portal appointments only. Reminders and Ask Spectrum follow the chips, never the view, so switching the view never hides a reminder.

Staff also see:

- a strip of shortcuts: **Safety log**, **My tasks**, **Report an incident**
- **Documents assigned to you**, each with **Acknowledge** and **Open & fill**
- **Readiness guides**, each with **Acknowledge**
- in **Your training** (the "Training to finish" card), their **Onboarding checklist** with how many steps are done and **Open**, while steps are left

**This week's progress** is on Home only (the sidebar no longer has a This week box). Each person picks what it counts under the gear (Customize your home page > This week's progress): the weekly checklist, tasks, water temperatures, fire drills, inspections and the rest, plus each of the team's logs that is due (daily, weekly or monthly). The week reads in full ("Monday, December 7th – Sunday, December 13th") and starts fresh on the team's first day of the week (Monday, or Sunday if a director picked it under Settings > Week starts on).

Directors set the two weekly targets there too (Customize your home page > This week's progress, under the list): each has a name (blank keeps "Water temps logged" or "Fire drills"), how many, and how often (a day, a week or a month). They are the team's, the same for everyone, and save as they are changed.

### Tasks (staff: My tasks)

Open tasks in a table: task, assignee (director view), client, category, due date, stage, priority. Done tasks sit in a Completed card (Today, Last week, Last month, All). Directors also get a **By staff member** table; clicking a name shows that person's open tasks.

- Filters: category tabs, a search box, Everyone (director), Any stage (To do: not started yet; In progress; Overdue: open past its due date; Done), and a sort (Due date, Priority, Assignee, Least progress).
- **Assign task** (director) or **Add task** (staff, always assigned to yourself).
- The tick box at the start of a row marks a task done.
- Clicking a task opens it:
  - **Edit task** (name, due date, priority, category, assignee; Save changes; directors get Delete task, which asks first)
  - A task needs a due date. Once the date has passed it shows as Overdue, on the list, the home page and Needs your attention.
  - **Steps** to add, tick, reorder and edit
  - **Notes**
  - **Sign-off**: "Sign off as <your name>" records name, date and time and marks it done
  - **Move to**: Not started, In progress, Done
- A done task opens read-only with **Re-open task**.
- Directors: **Edit categories** (the pencil in a grey circle) and **Task colors** (the palette in a grey circle) at the end of the tabs. Task colors sets the colours of due dates, categories, priorities and stages.

### Calendar (family: Appointments)

One shared calendar for appointments, events and outings, meetings, shifts, reminders and tasks, and where clients were.

- Views (kept per person): **Calendar** (the month, with the picked day's plan beside it), **Week**, and **List** (Upcoming, This week, This month, Past, All).
- **View** (once Google is connected): **All**, **Portal**, or one Google account, the same bar as on Home. The page always opens on **All**.
- **Calendars**: a row of chips, one per calendar the person can see in that view (Company calendar, their own, the director's extra calendars such as a day program or a van, and their Google calendars), grouped by Google account in All when there are two or more (click a group's name to hide or show all of it). Click one to hide or show it; the choice is per person and holds on Home too. A shown calendar has a ring around it, a hidden one is greyed out, and hovering a Google calendar names its Google account. **＋** (Add calendar) opens one menu: **Add a Google calendar** (one you own, by its ID), **Link another Google account**, **Connect Google Calendar** (when it isn't), and for directors **Create a portal calendar** (the team's own, like Therapy or the van).
- The Calendar page shows every kind (appointments, events, meetings, shifts, reminders, where someone was, Google events); to hide something, hide its calendar with its chip. Accountability is the Weekly Resident Accountability sheet (see Accountability).
- Tools: "Search the calendar…", **All clients** (pick one client's UCI to see only that client's appointments; not for families) and appointment-type chips that filter to one type (the one picked has a ring). Directors also get **Add category** (the + in a grey circle) and **Edit categories** (the pencil in a grey circle); hover over one to see its name.
- **Category icons**: each appointment, event and meeting shows its category's icon (Dental's tooth, Day program's leaf, or the icon a new category was given) in the month's days and the week, and in the day's plan the icon and the category's name come first, with Appointment (or Event, Meeting) under them, then the title. Google events keep their dot.
- **Connect Google Calendar**. Once connected: "Refresh Google" and "Google ✓ · Disconnect" (with two or more Google accounts, "Google ✓ · 2 accounts", which opens them in the settings). After a page load it may show "Checking Google Calendar…" for a few seconds.
- The gear: **Calendar settings** (see Calendar settings below).
- **Add item** opens a menu:
  - **Appointment**: a client's visit
  - **Event or outing**
  - **Meeting**: a team meeting, an IPP or a care plan review
  - **Shift** (directors only)
  - **Reminder or task**
  - **Where someone was** (an Accountability entry)
- Clicking an appointment opens it: Reschedule (Save new time), Cancel appointment or Restore appointment, Edit details, Notes, and "Attach a document".
- A shift on the day plan lists who is on it; a director clicks a name to change that shift.

Events and meetings can be for the whole team (Client: "No one client (the whole team)"); everyone but families sees them.

Each appointment goes on a calendar: the **<team name> calendar** (shared), **<your first name>'s calendar** (yours alone), or one of the team's own calendars (a day program, therapy, the van; **＋ Create new calendar** at the bottom of the Calendar list makes one). Google calendars aren't in that list: "Also send to Google Calendar" sends it to Google, and **Goes in** next to it picks which of your Google calendars (the main one of each account you connected, or a calendar you own) for this appointment. Directors also set "Who can see this appointment": everyone with access to the calendar, or only listed staff.

Staff see the page without Shift. Family see "Appointments" for their one client, with no Add item.

### Clients

A table of clients: UCI, home, service, active meds, next appointment, standing alerts. Click a column to sort; use the filter box. Staff see only the clients they have access to.

- **Add client** (director) opens the Add a client page.
- Click a row to open the client.

### The client page

Titled with the client's UCI, then home, program and guardian. Standing alerts show in a red bar.

- Header: **Report incident**, **Export record** (the full record in the print window; choose "Save as PDF"), **Delete client** (director), the gear (Customize layout).
- Tabs: **Overview, Care, Appointments**, then a tab for each of the client's binders (**Daily Logs binder, Medical binder, Agency binder, Behavioral binder**, and any client binder the team added), **Incidents, Directory**, and **＋ Binder** (directors).

**Overview**

- **Face sheet** (v12.73; it was the Profile card): a photo, then UCI, home, program, age, in service since, guardian, standing alerts. The photo spot says "No photo yet" until one is added: **Upload photo** (from the computer or phone) or **Take a photo** (the camera on a phone or tablet). The photo is filed like any of the client's files, in their Agency binder, Face Sheet folder; the newest photo there is the one shown, and **Change photo** adds a new one. **Print** prints the face sheet with the photo. No SSN goes on the face sheet; the client is named by UCI only. Editing the details is a director action in edit mode.
  - Under them (v12.75), the details from the paper face sheet in three groups: **About the person** (gender, ethnicity, hair color, eye color, primary language, other communication modes, religious preference, identifying marks, general physical appearance), **Placement** (facility, facility address, facility phone, facility contact person, admission date, admitted from, legal status) and **Health** (allergies). A detail not filled in shows a dash, and the card says how many of the 17 are filled in. **Fill in details** (or **Update details**; staff and directors) opens the form. The facility, its address, phone and contact are the home's: filled in once, they show for everyone in that home, and the facility is the home's name until someone names it. The person's name, date of birth and ID numbers (Social Security, Medi-Cal) stay on the paper copy: a detail with an ID number in it (7 digits or more) is turned away. **Upload the paper face sheet** files the signed paper copy in the Agency binder, Face Sheet folder. **Print** prints the details too.
- **Weekly checklist**: tick items as done; each tick records name, date and time. Anyone but family can add an item; only a director removes one. When every item is ticked, the week is filed to this client's Daily Logs binder. Each week starts clear on the team's first day of the week. **Past weeks** (under the list) keeps every earlier week: its dates, how many were done and what was ticked, with **Print**. When a new week starts, last week is filed to this client's Daily Logs binder too, done or not (once, even with several people signed in). The team's **Weekly checklist** page (open it from Home's weekly checklist number) lists every client's items for this week, with **Past weeks** for all clients underneath, each week with **Print week**.
- **Internal notes**: staff-only notes. "@name" notifies a teammate.
- **Recent activity**: click an entry to go where it happened.
- **How to support <UCI>**: a free-text support profile.
- **IPP goals & notes**: Add goal; "Open goal & notes" adds a dated, signed progress note to a goal.
- **Progress notes**: **Write note** with a category (Health, Diet, Behavior, Hygiene, Community, Shift). Click a note for "Add to this note", Edit or Delete (your own), and "Mark reviewed" (director).

**Care.** The daily record, one day at a time. Pick a day on the small calendar (dots mark days with entries), or "Show the full history". **Record vitals** (blood pressure, heart rate, temperature, respiration, oxygen, weight, glucose, pain) and **Log an activity** (meals, fluids, bathing, toileting, dressing, mobility, sleep, activity, with the level of support). Click an entry to edit or delete it.

Under them are the team's own **client logs** (a sleep log, a seizure log, anything the team tracks): each has its own button (＋ and the words the director chose, ＋ Add an entry by default) that opens its form, and a table of that day's entries (Time, each field, By, Notes; Date too with the full history). Staff and directors fill them in; click a row to edit or delete it. A log can be for every client or only some. Directors get **＋ New client log** at the bottom of the Care tab (and **Restore** for logs they removed). The button words on Record vitals, Log an activity and each client log are the team's: a director changes them in edit mode (see Customize layout).

**Appointments.** This client's appointments with a week strip, All, Upcoming, Past week, Past month, a search box and **Add appointment**. Click one to see it beside the list.

**The binder tabs.** Each client has their own binders: the Daily Logs binder, the Medical binder, the Agency binder (face sheet, emergency info, insurance, IPP, SIR) and the Behavioral binder, plus any client binder the team added. Each binder is a tab on the client's page, and the same binder shows on Documents under Client binders (one set of files, not two copies). A tab opens on the binder's folders as cards, then every document in it; click a folder card to open the folder, and **‹ Back** goes up a level, stopping at the binder.

- The line under the heading says how many documents the binder holds and that it is synced with their binders on the Documents page.
- **New from template**: pick a blank form; it opens as a draft in this client's files.
- **Upload**, **Link a document**. (Take a photo is on Documents, in Upload document.)
- The ⋯ at the top: **Print or save as PDF** and **Download files**.
- A document's ⋯ has **Print or save as PDF** and **Download** for that one document.
- Folder ⋯: Open, Add a document, Add a subfolder, Print or save as PDF, Download files, Rename folder, Delete folder.
- Search looks through the binder, and **Filed** shows only what was filed in a period (This week to Last year, or Pick dates). The tick box in the table's header picks every document shown. Tick documents to **Move to…**, print or save them as one PDF, download them, **List as spreadsheet**, or delete them. Directors can drag a document onto a folder card or the binder in the path at the top.
- **＋ Binder** (directors) makes a new client binder (such as School), which every client gets as a tab, and on Documents too.
- **Not in a binder (n)** shows only when some of the client's documents are filed in a binder clients don't have (older ones); move them from there.

**The Behavioral binder** has the folders Behavior Calendar, Behavior Analysis, Risk Analysis, Behavior Data Sheet, Communication Log, Behavior Consultation Log and Consultant Hours. The last two are signed in ink on site: their folder has **⎙ Print the blank form** (the Behavior Consultation Log; for Consultant Hours, **⎙ Print with the care home filled in**, Alta's form 23 with the home's name and the client's UCI on it, and **Alta's PDF**), **⇧ Upload the signed copy** and **Take a photo**, so the signed page is scanned or photographed and filed there.

**The MAR (v12.74).** Each client's Medical binder has a **MAR** folder, first, and its tab opens with a MAR card: how many signed MARs are on file (**Open the MAR folder**), **⎙ Print the blank MAR**, **⇧ Upload the signed MAR** and **Take a photo**. The MAR stays on paper: nothing about medications is entered in the portal. Print the blank MAR picks the client (or Blank) and the month and prints Ezra's MAR on one landscape page: days 1 to 31 (days the month lacks shaded), six medications a page, each Medication box with the Daily Medication Log's lines (Drug, Dose, Frequency Given, Side Effects, Reason for Use, Special Instructions, Physician) and Start and Stop, then diagnosis, diet, comments, allergies, physician, the A to E notes, and name, record, birth date and sex. The client's UCI is printed in Record # and the home in Facility Name; the name is written on the paper. Upload the signed MAR opens the upload window on Medical › MAR with the name "Signed MAR — UCI — Month Year"; Take a photo files there too. The MAR folder can't be deleted or renamed. On Templates, the Medication record (MAR) template prints the same sheet: Print blank, Fill it in and New from template on a client's file all open Print the blank MAR, and no draft is made. Daily Logs › MAR keeps what was filed there before and points to the Medical binder. Family members can print the blank but not upload.

**Incidents.** Everything filed for this client. **Report incident** files a new one. The team's Incident protocols are listed below. A new team starts with the eight standard special incident types (Missing person, Suspected abuse, Suspected neglect, Serious injury or accident, Medication error, Unplanned hospitalization, Death, Victim of a crime), each with its steps and the 24-hour and 48-hour reporting times; the director adds who to call, and can rename, add or delete types. A team that made its own types first can add the standard ones from Incident protocols (**＋ Standard SIR types**).

**Directory.** The client's own **Providers & contacts** (their doctors, dentist, day program and case manager; **＋ Add contact**), then the providers and resources assigned to this client, plus team-wide entries. **Add entry**; click an entry to edit or call.

### Staff (director)

Tiles for Trainings outstanding, Certifications current and Open staff tasks, then the **Staff roster** (name, role, access level, home, certifications, trainings outstanding, onboarding steps done, open tasks). Click a person to open their staff page.

- **Add shift**.
- **Add staff**: full name, initials, role, primary home, **Access level** (Staff, Nurse or Administrator), date of hire, work email, up to two starting certifications, and "Email them an invite to sign in" (ticked by default). Saving shares the team's onboarding steps, sends a welcome notice ("Your onboarding checklist is on your Profile page, under Onboarding."), and emails the invite if there is a work email.

### The staff page

- Under the name: their access level (Staff, Nurse or Administrator).
- Header: **Task**, **Shift**, **Client access** (All clients, or Only these clients), **Access level** (directors), **Send reminder** (about a certification, a course or a task), the gear (Customize layout).
- Edit mode adds **Edit details**, **Invite to the portal**, and **My icon & color** (or "Set their icon & color").
- Cards:
  - **Onboarding checklist**: a progress bar and each step with its tick. Directors get **＋ Add a step** (a step and an optional link, for this person only), **✎ Edit steps** (rename, move ↑ ↓ or remove a step; **✓ Done** when finished) and **＋ Share a checklist** (one of the team's checklists). When staff tick a step, the directors are told; when the last one is ticked, that the checklist is complete.
  - **Certifications**, with Add credential; anything expiring within 90 days goes into the reminder email
  - **Open tasks**
  - **Shifts this week**, with Add shift
  - **Staff folder**: the staff member's binders on a shelf (the facility binders and any staff binder the team added; never a client's binders): binder cards, folders, subfolders, picking, printing, downloading; its ⋯ also prints the staff file summary
  - **Training & onboarding**: **Assign a course**, **Share onboarding steps**. **＋ Course** with no courses in the library yet offers **＋ Create a new training** (the form builder, assigned to this person). When staff complete a training, the directors are told.
- The staff page, the Staff roster and Training & onboarding read the onboarding and training progress again every 30 seconds, so a step ticked on another computer shows without a reload.

### Training & onboarding (director)

Three lists:

- **Training library.** **Add training** opens the form builder (below): the name and what it covers, the length, a due date, a link to the course or video, materials (files, uploaded when you save; ✕ takes one off), **Required for everyone** or the people it is assigned to (each person assigned is told), whether staff sign it with their full name when they mark it complete (on by default), and optional questions (a short quiz, or what they took away). Open a course to see who has it and who has completed it, its materials (link, files, Add a file) and notes, with Assign, Remind outstanding, **✎ Edit** (the same builder; who has completed it is kept) and Delete. When staff answered or signed, the course also shows **Signed and answered**: who, when, and each answer.
- **Readiness guides**: protocols staff sign off on. **Add guide** opens the form builder (below): the title, a review note, the guide itself, a link to the full document, optional questions, and whether staff sign it with their full name (on by default). Open one to see who has acknowledged it, with Remind pending, Edit and Delete; a director also sees **Signed and answered** (who signed, when, and their answers). Renaming a guide resets acknowledgements.
- **Onboarding checklists**, one per path (portal, HIPAA, medication, CPR and so on). **Create new checklist** opens the form builder with one card per step (the step, a note, a link, Required). To change one later, open it and, with the gear on, click **✎ Edit** (the same builder). Links on steps and guides must be web addresses (https://…); one typed without https:// gets it added. Open one to Add step, reorder steps, **Share with a new hire**, Rename or Delete; **Edit** opens the builder again.

**The form builder** (new safety logs and inspections, onboarding checklists, readiness guides and trainings) works like Google Forms. It opens full screen with **Questions** (or **Steps**) and **Preview** tabs, and **Cancel** and **Create** (or **Save**) at the top. Each question is a card: the question, the kind of answer (Yes / No, Pass / Fail and the other scales, Multiple choice, Checkboxes, Dropdown, Number or reading, Date, Time, Paragraph, Section title; a guide's or a training's questions take Yes / No, the choices and Paragraph), the answer as people will see it (options you type straight in, with **Add option**), a helper note, **Required**, ↑ ↓, Duplicate and Delete (with Undo on the message). Drag a card by its ⠿ to move it, or use the arrow keys on the ⠿. **＋ Add a question** adds one under the card you are on. On a log, a Number can have a range (outside it shows red), an option can be **Flag red**, and **Count it … a week** puts a line in This week's progress. Esc closes the builder without saving.

Staff complete training from their home page: Your training > Open, or Mark complete. When the training has questions or a signature, Mark complete opens a window first: the course link and materials, the questions to answer, and their full name to sign.

### Safety log

Logs filled in regularly. Directors make a log with **＋ New log or inspection** (top) or **＋ New log** (Logs due).

- **Logs due** (first): every log the team has. A log that is due daily, weekly or monthly shows how many times it has been done today, this week or this month against how often it is due (a month runs by the calendar month) and the last person to do it; a log with no frequency says **Not scheduled**. Each row says where its reports file (binder / folder) and has **Start**. Click a log (or **⋯**) for **Preview**, and for directors **✎ Edit** (the form builder: its lines, how often, where reports file, button text) and **✕ Remove**. The card names the week ("This week: Monday, December 7th – Sunday, December 13th"). A log done as often as it is due turns green, says "Done this week" (or today, this month) and moves to the bottom.
- **Completed logs**: the period switch is here: **This week** (the usual), **This month** or **Pick dates** (a from and a to, with quick picks: **Last 3 months**, **This year**, **Last year**, **Last 3 years**). Every log is kept for at least 3 years; nothing is deleted on its own. Picking a period older than the last 13 months reads those logs back first ("Reading the logs from … on"). The card says what the period holds (fire drills, water readings, finished logs, signed paper logs) and lists every log finished in it, newest first, under each month when the period runs over more than one. Click a log to open it (its answers, who did it, when and where it is filed) with **Print**, and for directors **File** and **Delete**. To print or file several: tick them one at a time, tick a month's box for that whole month, or **All shown** for the whole period; then **Print or save as PDF** (each log on its own page) or, directors, **File to a binder**. **Print this period** prints everything in the period as one packet: a contents page, the fire drills, the water readings, the signed paper logs, then each finished log on its own page. **Spreadsheet (Excel)** downloads the same as an .xlsx file: a Summary sheet, Fire drills, Water temperatures, a sheet for each log with a column for each of its lines, and Signed paper logs. It opens in Excel, Numbers or Google Sheets. Directors and staff; families don't see the Safety log.
- **Where finished logs go**: each log files its reports to the binder and folder set when it was made (Where reports file, in the form builder), and every finished run is filed there on its own. The Fire drill log files to the Facility binder, Fire Drills & Safety, and the Water temperature log to the Facility binder, Water Temp Logs.
- **Signed paper logs**: **Upload signed log** files a wet-ink copy to the Facility binder against its period.
- **Fire drill log**: **Log a drill** (home, shift, time started, evacuation time, all residents accounted for, issues). A warning shows when no drill was logged this month. Directors have **✎ Edit log** next to it: the form builder for its fields (rename, add, remove, reorder), and the card's columns follow them. Click a drill to see all of it, with **Comment**, **Edit** and **Print**.
- **Water temperature log**: **Add reading** (kitchen sink, bathrooms, refrigerator, freezer, time checked). Readings over the limit show in red; the limit is 120°F at fixtures unless the director changes it. **✎ Edit log** works the same way, and a reading opens when clicked.
- The full **Fire drill log** and **Water temperature log** (click the card's heading) list the entries of the period picked in Completed logs; tick some to print, or **Select all**.

The words on Log a drill, Add reading and a log's Start button are the team's: a director types over them in edit mode, or sets **Button text** when building the log (New log or inspection, or the gear > Create a log).

Clicking a log's heading opens every entry, to tick and **Print**, **Print for wet signatures**, **Comment** or **Edit**. Directors also get File week to binder, File to binder, Edit limit, the log's gear (change its lines) and delete.

A log or inspection runs full screen. Answer each line; out-of-range answers are flagged. A line can take a note, or an action that becomes a task. **Complete & file to logs** files the report, with the time and score, to the Facility binder.

Directors also get **New log or inspection**, which opens the form builder (see Training & onboarding): the questions, **How often is it due?** (Daily, Weekly, Monthly or As needed, and how many times), the button text, where completed reports file (the binder and folder) and an open observation box at the end. Certification expiry dates are on the Staff page.

### Accountability

Alta's **Weekly Resident Accountability** form (ACRC form 37), filled in on screen. The page is one week: a block for each day (in the team's week order), a row for each client (by UCI), and an hour box from 6 AM to 5 AM the next morning. Each box gets a mark: **C** care home, **D** day program, **H** home visit, **V** vacation, **I** independent.

- **Pick a mark, then click an hour or drag across hours** (on a phone, tap an hour; the sheet scrolls sideways). **Clear** takes marks off. **Fill empty hours with …** on a day fills every empty hour for everyone shown.
- **‹ ›** move a week, **This week** comes back, **Go to a date** opens the week that date falls in, to review any past week. With more than one home, a care home picker narrows the rows.
- **Add details** (next to Mark hours): click an hour to open its entry (where, who with, why, notes), or start a new one at that hour. **＋ Where someone was** does the same for any day.
- Marked hours are saved as Where someone was entries, so they show on the Calendar too (named by their mark). An entry made with details shows on the sheet with its mark worked out from the place (a day program is D, the person's home is C, and so on; **On the weekly sheet** in the entry form picks it), drawn lighter, with a dot in the corner. Details this week, under the sheet, lists those entries.
- **Print the sheet** prints Alta's layout: a page per care home, six people a page, the care home and the week at the top, the marks in the boxes, the legend at the foot.
- **File this week** files each person's sheet in their Daily Logs binder, **Weekly Resident Accountability** folder (only people with hours marked that week).

Staff use it the same way. Family do not see this page.

### Documents (director)

The binders: completed and filed paperwork, organized the way licensing expects. Blank forms are on Templates. Documents opens on the **Binder shelf**, in this order (client binders first; logs and papers for the home itself are in the Facility binder):

- **Search, Sort, Undo and Redo** at the top. Search looks through the facility binders: every document's name, binder, folder and note. Sort: Custom order, Name, Last updated. ↶ Undo and ↷ Redo take back or redo a move or a rename (also Ctrl+Z, and Ctrl+Shift+Z or Ctrl+Y), up to 20 steps; the message after a move has its own **Undo** button. A delete cannot be undone (it asks first).
- **Client binders**: each client has their own binders (Daily Logs, Medical, Agency, Behavioral, and any client binder the team added); "Every client has:" names them. A card per client: click one to open that client's binders here (the same files as the binder tabs on their page). Directors also get **＋ New client binder** (a binder every client gets, such as School) and **＋ Add a client**. A client card's ⋯: Open, Link a document, Print or save as PDF, Download files (all of that client's files).
- **The Facility binder**: paperwork for the home itself, not one client (fire drills and safety, water temperature logs, inspections, attendance, licensing, policies and procedures, staff schedules). Its card says how many files and folders it has; click it (or **Open**) to open it on its own page. A binder the team adds with **New binder** sits next to it (the heading then reads Facility binders).
- **Recent documents**: the newest documents filed in the facility binders, in a table (Name with where it is filed, Type, Updated). While searching it shows the matches instead.
- **Staff binders**: a card per staff member, with how many forms are assigned, how many documents they have and how many are still to acknowledge.
- **A binder's page**: a crumb back ("All binders › Medical binder"), **Add a document**, its folders as folder cards (each says how many documents and subfolders; "Click a folder to open it."), every document in the binder in one table, and its Resources and guidelines. Click a folder card to open that folder on its own page ("All binders › Medical binder › Dental") with its subfolders and only its documents; a subfolder opens the same way, one level further. **‹ Back** goes up one level (a subfolder to its folder, a folder to its binder, a binder to the shelf), never to another page.
  - Binder ⋯: Add a document, Add a folder, Rename binder, Print or save as PDF, Download files, Delete binder. Folder ⋯: Open, Add a document to this folder, Add a subfolder, Print or save as PDF, Download files, Rename folder, Delete folder. A subfolder's ⋯ is the same, without Add a subfolder. Folders stop at Binder › Folder › Subfolder.
  - Directors rename a binder, folder, subfolder or document by clicking its name with the gear on (edit mode), or from its ⋯. Two binders can't share a name, nor two folders in one binder, nor two documents in one place; a binder name is at most 80 characters.
  - **Picking to print or download**: tick documents, tick folders on a binder's page, or tick whole binders on the shelf, then **Print or save as PDF** (one document, each on its own page, with its e-signature and who signed it and when) or **Download files** (a .zip of the stored files, each with its own name, and a page for each filled-in form). A binder's or folder's ⋯ does the same for all of it.
  - **Filed** (next to the search box): Any date, This week, This month, Last 3 months, This year, Last year or **Pick dates** (a from and a to). The table shows only what was filed in that period and says so. **☑ Pick all N shown** (directors) picks every document the filter shows, every page of it, ready to print, download or list.
  - **▦ List as spreadsheet** (in the bar once something is picked): an .xlsx with a row per document: its name, binder and folder, type, the date it was filed, who filed it, and who signed it and when.
  - With two or more documents a window opens first: each folder with its documents, all ticked. Untick anything to leave out; for printing, **↑ ↓** set the order of the folders and of the documents in each (for that printout only; the binder keeps its own order). Then **Print or save as PDF** or **Download**. A record with no stored file (the sample ones) downloads as a page saying so.
  - A filed document shows "✓ Signed" with who and when, or a **Sign** button. Its ⋯: Open, Rename, **Move to…**, **File in a client’s binder…** (moves it into one client's binder and folder), **Print or save as PDF**, **Download**, Delete.
- **Moving documents** (directors, no edit mode needed): press on a document and drag it onto a folder card, a binder card or the binder in the path at the top (that takes it out of its folder). A chip under the pointer says what is moving and the place it would land lights up; Esc puts it back. It works with a mouse, a finger or a pen. Tick several and drag one of them to move them all. Or tick them and use the bar: **Move to…** (pick the binder and folder), **Delete**, Clear. A document keeps its name, signature and stored file when it moves. Dragging near the top or bottom of the window scrolls the page.
- In edit mode (the gear), drag a binder card or a folder card by its ⠿ to reorder them; **＋ Add a folder** (or **＋ Add a subfolder** inside a folder) is the last card on the page.
- **📷 Take a photo**, at the top of the Upload document window on Documents ("A paper copy? Take a photo instead"; on a phone or tablet it opens the camera; on a computer it picks photos): photograph each page of a completed paper document, reorder or remove pages, give it a title and pick where it goes (a binder and folder, or a client's or staff member's file). The pages are put together into one PDF and filed.
- **Recent activity**: documents and templates added, changed, signed, assigned or deleted.

Buttons:

- **New binder**.
- **Upload document**: File, Title, Binder (the Facility binder unless you pick another), Subfolder. The Subfolder choice decides what it becomes (a client binder offers only Blank forms and Resources & guidelines here, since its documents are each client's):
  - "Blank forms (the Templates page)": a blank form, optionally "Make it a form to fill in on screen"
  - "Resources & guidelines": a reference document
  - a folder: a filed document

### Templates (director)

The blank forms the team works from. Two tabs at the top: **Template library** and **In progress**.

- **The shelf**: a card for each binder (Agency, Medical, Daily Logs, Behavioral, Facility, and Other templates for forms that file outside the binders), each saying how many templates and folders it holds. Click a card (or **Open**) to open that binder on its own page.
- **All templates**: every template in one table, with search and Sort (Custom order or Name); ↶ Undo and ↷ Redo sit next to Sort, as on Documents. Each row: the badge, the name, how many fields and signatures, where it sits; its **Status** (Ready; Needs setup for an uploaded form with no boxes yet; Print and file for a plain PDF or Word file); **Completed copies file to** (the binder and folder its signed copies go to); and **Fill out** (or **Set up fields**, or **Open** for a file).
- **A binder's page**: a crumb back ("All template binders › Daily Logs binder"), the binder's **folders** (the same folders as on Documents: Medical has Lab Works, Physician Visit, Dental…) as folder cards with a count, then the templates in that binder. Click a folder card to open that folder on its own page, with its subfolders; ⋯ on a folder: Open, Upload a form here, Add a subfolder, Rename folder, Delete folder. **‹ Back** goes up a level. Directors rename a binder, folder or template by clicking its name with the gear on.
- **Pick several** (directors): tick the box on each row, then **Move to…** moves them together.
- **In progress**: every form started from a template and saved as a draft, not signed yet, with where it is filed. **Resume** opens it to carry on; its ⋯ has Open where it is filed and Delete draft.

- **The badge** on each row says what it is: **FORM** (a form you fill in on screen), or the file it is: **PDF**, **DOC**, **JPG**/**PNG** (an uploaded form shows the type of the file it was made from). A PDF or Word file from the library only opens or prints; a FORM fills in, signs and prints. (Older builds said "Editable in-app" for the library's fill-in forms; that label is gone.)

- **Create new template**: build a form block by block.
- **Upload a form**: turn a PDF or a photo of a paper form into a template that keeps the original page. It carries the Ask Spectrum sparkle because the form reader is AI.
- Click a row to open the template editor. **Fill out** opens the fill-in form, which shows its three steps along the top: 1 Fill out, 2 Sign, 3 Save to Documents.
- Row ⋯: Fill it in, Open the template, Rename, **Move to…**, Assign to staff, Print blank, Delete template. Library rows: Open (or Fill it in, Sign, Print), Rename, **Move to…**, Delete.
- **Wet signature only** (directors): some forms must be signed by hand on paper. A template's or library form's ⋯ has **Wet signature only**; a folder's ⋯ on Templates has **Wet signature only (whole folder)**, which covers every form filed in that folder and its subfolders (one form in it can still be let off with **Allow e-signing again** on its own ⋯). Such a form's Status says **Sign in ink** and its row has **⇧ Upload signed**. Its fill-in form has no Sign and finalize: the steps read 1 Fill out, 2 Print and sign in ink, 3 Upload the signed copy, and the buttons are **⎙ Print to sign in ink** (the answers printed, the signature lines left blank) and **⇧ Upload the signed copy**. **Allow e-signing again** turns it back. Copies already signed on screen stay as they are. The setting is the team's.
- **Move to…** (directors): pick the binder and the subfolder. A template's signed copies then file there; a library PDF is listed there. Saved for the team.
- **Dragging** (directors, edit mode or not): press on a row and drag it onto a folder card, onto a binder's card on the shelf (outside any folder), onto the binder in the path at the top, or onto another form (to its binder and folder); two templates in the same folder reorder. It follows a mouse, a finger or a pen, shows what is moving, and Esc puts it back. Tick several and drag one to move them all. Moves, the order and renames can be undone (Ctrl+Z or ↶). In edit mode each row also shows a ⠿ handle. **＋ Add a folder** (the last card on a binder's page; **＋ Add a subfolder** inside a folder) adds a folder to that binder (Documents gets it too) and puts its name in a box to type over.
- Incident protocols are on the Incidents page (and each client's Incidents tab), not on Templates.

The two editors:

- **Create new template** ("New template"):
  - "Add a field" bar: Short answer, Long answer, Date, Time, Amount, Yes / no, Multiple choice, Table, Checklist, Section heading, Paragraph, Signature, plus More… (Rating, Person, Place, Email, Phone, Link, File or photo, Title, Divider)
  - a format bar (size, bold, italic, underline, colour, alignment)
  - Click a kind, then click where it goes, or drag it there. Click a label to rename it. Drag a field by its ⠿ to move it (a blue line shows where it lands). The 🗑 on each field deletes it (or select a field and press Delete).
  - Footer: Fill it in, Assign to staff, Cancel, Print preview, **Save template**
- **Upload a form** ("Set up the uploaded form"):
  - Undo, Revert, **Find boxes**, and "Add a box": Text, Paragraph, Date, Time, Amount, Tick box, Signature
  - Click a box to name it ("What goes here?"), change its kind, Duplicate or Remove it. Drag to move, pull the corner to resize. Boxes in a table can be changed a column or row at a time.
  - Footer: Fill it in, Assign to staff, Cancel, Print blank, **Save template**
  - The page itself cannot be changed, only the boxes on it

Create new template has "Files to" under its name: the binder its copies file to and, next to it, the folder, which is also where it is kept on Templates (or a client's or a staff member's file). Upload a form has "Keep it in Templates" and "Subfolder", which pick the section and the subfolder; the note under them says where signed copies go.

### Directory (director)

Providers, programs and resources the team refers to, in category tabs, with sort and search.

- **Add entry**: Category, Name, Organization, Phone, Fax, Email, Notes, and "Who sees this provider" (tick clients, or none for the whole team).
- Open an entry for Call, Email, Delete or Save changes.
- **New category** at the end of the tabs; on a category tab, "Rename, icon and color" and Delete category.

Entries ticked for a client show on that client's Directory tab.

### Change log (director)

Every change made in the portal, with who made it and the client ID (never client names). Tabs: Everything, Documents, People, Care, Admin. Search, newest or oldest first, and All time, Today, Last 7 days, Last 30 days.

- **Add entry**: Category, What happened, Detail; Add to the log.
- **Export / print**.

### Family pages

Overview (their home page), Appointments (read-only calendar), Documents ("Shared with you by the care team") and Messages, all for their one client only. In a real team on Development, the family preview says "Nothing to show yet", because family sign-ins do not exist in this pilot.

### Messages (top bar envelope)

Directors and staff open Messages with the envelope in the top bar; its red number counts unread messages.

- Left side: **Team** (everyone with a sign-in, then staff with "Not signed in yet"), then **Conversations**. A green dot means someone was in the portal in the last few minutes; otherwise it says "Last seen 2 h ago" or similar. "New" marks people for a week after joining.
- **New message**: To (a director, a staff member, or a house team as a group), Subject, Message, then **Send message**.
- Clicking a person under Team opens your conversation with them, or starts one.
- ◫ attaches a document by reference; the other person opens it in the portal.
- Directors can delete a conversation (✕).

While Messages is open, new messages arrive on their own and a half-typed message is kept. Elsewhere the unread count updates about once a minute.

### Notifications (top bar bell)

A panel with **Needs your attention** first (with a count: things to act on, such as no ride arranged, each with its attention icon and colour), then Upcoming appointments (with a Reminders link), System notifications (this week's only, by the team's week; task assigned, onboarding shared, SIR clock started and so on; a notice about an incident, a task, training, a certification, a ride or billing carries that kind's attention icon and colour, an appointment notice stays plain) and unread Messages & questions. Click an item to go to it. A notice about a new appointment says the appointment's date and time ("Wed, Dec 2 at 10:00 AM") and, on its own line, when the notice was sent. A director sees each notice once. A notice you open leaves your list; one that opens nothing has a ✕ to clear it, and Clear all clears the rest. What you clear stays cleared on every device; it is only gone from your own list. For staff, the "Welcome to the portal" and "Onboarding checklist shared" notices open their onboarding checklist.

### Ask Spectrum (top bar)

The AI assistant. Open it with **Ask Spectrum** at the top right (a floating button on a phone or tablet).

- Type a question and press Enter, or tap a suggested question.
- **Talk** (the sound-wave button next to the question box) starts a conversation out loud: ask, and Ask Spectrum answers in a voice, back and forth, until you press **End** (or say goodbye). The bar at the top says whether it is listening or speaking, has **Mute** and **End**, and says who is who: out loud, clients are "Client 1", "Client 2" and houses "Home A", "Home B", so ask by number, not by name. What is said shows in the chat with the real UCIs and is kept in Past chats. It only reads: it never adds or changes anything. Closing Ask Spectrum ends it. If the microphone is blocked, it says how to allow it. If the browser keeps sound off (some phones and Safari), the bar says "Sound is off in this browser" with **Tap to hear Ask Spectrum**: tap it and the answer plays. While Ask Spectrum speaks, the page also checks her voice for faults (a howl, a whistle, static, her voice cutting out, a symbol read out loud) right in the browser; nothing is recorded, and if it finds one, AI Paragon gets a short note with only the kind of fault and when it came, never what was said. (On iPhones and iPads that check is off for now.)
- **Picture** (directors only; the picture button left of the question box) sets up a binder from a photo or screenshot: a photo of a paper binder's tab page or dividers, or a screenshot of folders (Google Drive, a computer's folder list). Pick the picture (or paste a screenshot into the question box, or drop a photo on Ask Spectrum), say where it goes if you like ("for every client", "add these to the Medical binder", "call it Vehicle binder"; a name you give is used even if you mention another binder), and press send. The words in the picture are read on this device; the picture isn't sent anywhere. The answer says what it read (the binder's name, its folders, and subfolders set in under them) and **Where it goes**, with **Add it**, **Change it first** and **Cancel** (48a).
- The **⋯** button next to expand and close has **Start a new chat** (the chat you were in stays in Past chats), **View past chats** (yours only), and, once a chat has a question in it, **Rename this chat** and **Delete this chat** (it asks first).
- Answers can carry buttons. **Open the <form> directly from Documents: <binder> · <tab>** opens that blank form or report template itself (staff see **Open the <form>**). **File an Incident Report** opens the incident report form. **Go to …** opens a page.
- Every page has an Ask Spectrum chip under its title with a ready question; on a client's page it asks for that client's last week.
- It answers only from records the person is allowed to see.

### Your profile and Account settings

Click your name at the bottom of the sidebar for your **profile**: credentials (Add credential), and for staff with a checklist shared with them an **Onboarding** tab ("Onboarding · 2 of 5"), where they tick each step as they do it, About (sign-in email, Team alerts and Team website for directors, role, time zone), Preferences (date format and time format, 12-hour or 24-hour), your signed agreement, and Account settings, "Start over on this dashboard" and Sign out. Directors also see **Workspace: <team name> ✎ Edit** under their name, which renames the team for everyone.

**Settings** (top of the profile) or **Account settings** opens the Account window:

- **Profile**: name, sign-in email, role, time zone (Change).
- **Security**: Change password.
- **Get the app** (on np.aiparagonconsulting.com, also under Continue with Google on the sign-in page): on Android and computers, **Install** opens the browser’s own install in one tap. On an iPhone or iPad, **Add to Home Screen** opens a guide with the exact buttons for that device and browser and an arrow pointing at the button to tap (Apple doesn’t let a website add itself): in Safari on a newer iPhone, the **•••** button next to the address bar, then **Share**, then **Add to Home Screen** (maybe under View More), keep Open as Web App on, then **Add**; on older iPhones, **Share** in the bottom bar; on an iPad, **Share** at the top right. If the portal was opened inside another app (Gmail, Facebook, LinkedIn), the guide says to open it in Safari first and has **Copy link**. The app is the same portal, opened full screen from its own icon; it asks you to sign in each time you open it. On a phone or tablet, Home also shows a Get the app strip until you tap **Not now**.
- **Notifications** (Reminders, alerts and the daily summary for the team): for directors, a line summing up the reminders and the daily summary, then **Notification settings**; for staff, **What reaches me**. "Run setup again" for the director who set up the team.
- **Team access** (director): everyone who can sign in, Remove for staff, **Invite a director**.
- **Demo vs. Development** (director).
- **Week starts on** (director): **Monday** (Monday to Sunday, the usual) or **Sunday** (Sunday to Saturday). It is the team's, for every week in the portal: weekly checklists, Logs due, This week's progress, Home's month and the Calendar. This week's ticks stay ticked when it changes.
- **Workspace data** (director): "Restore sample data", "Erase all data (clean slate)". Erasing is permanent for everyone.
- **Lists** (director): Manage houses, Manage task categories.
- **Demonstration view** (director).
- **Dashboard page names** (director): **Rename pages** gives each page in the menu the team's own name (the family menu's pages are under their own heading). Binders are renamed on the Documents and Templates pages: click the gear, then click the binder's name.
- **Certification reminders** (director): how many days ahead, and who is told.
- **Session**: auto sign-out after 15 minutes, 30 minutes or 1 hour idle, or Never. Your setting only. Leaving the portal signs you out whatever this says (see Sign out).
- **Staff display** (director): Full names or Initials only.
- **Switch view** (directors).

### Customize layout (the gear)

On every page you can rearrange (Tasks, Clients, a client's page, Staff, a staff page, Training & onboarding, Safety log, Accountability, Documents, Templates), the gear at the top right of the page header is **Customize layout**. Clicking it turns on edit mode for that page: rename titles and descriptions, drag sections to rearrange them, hide what you do not use, add your own notes, table or quick links. The layout is yours and follows your login. Staff have the gear on their pages too.

Edit mode shows **Done editing** and **Reset layout** in the page header (Reset layout puts the page back the way it came); the gear steps aside until you are done. On Tasks, Safety log, Accountability, Training & onboarding, Documents, Templates, Clients, the client page, Staff and the staff page, the Edit, ✎ and ✕ buttons stay hidden until edit mode is on.

In edit mode a director can also:
- rename a binder: click its name on Documents, or its heading on Templates (shared with the team);
- type over the words of a log button (Record vitals, Log an activity, a client log's button, Log a drill, Add reading, a log's Start): they have a dashed outline and a ✎; Enter or clicking away keeps the new words, Esc undoes, an empty box puts the standard words back. The ＋ stays. Everyone on the team sees the new words;
- on a client's Care tab, add a **Client log** (Add notes > Client log), shared with the whole team.
- **Add notes** (edit mode, on any page you can rearrange): one section of your own with notes, links (a web address or a portal page) and a table, each part optional, in one form. Only you see it. Its ✎ opens the same form; sections made before (notes, a table, quick links) open in it too. Its title can be typed over on its bar or changed in the form: it is one name either way.

There is no separate Settings window on the pages any more. Page names are in your account settings (Dashboard page names), attention icons in Customize your home page, and everything about calendars, houses included, in Calendar settings.

### Calendar settings (the Calendar page's gear)

For directors, five tabs:

- **Calendars**: Google Calendar (Connect, Refresh, Disconnect) and, once connected, Your Google calendars (the main one, and the others you added with ✎ and ✕). With two or more Google accounts it is **Your Google accounts**: each account with its calendars under it, **Main** on the one portal appointments go to, **Use for appointments** on the others, ✎ (a name and colour only you see) and **Disconnect** (that account only). Then **Portal calendars** (directors): the team's calendar, your own and the ones the team made, each of the team's with a ✕ to delete it. Click one to open its page: name, colour, icon, Private, **Who sees it** (Everyone on the team, or Only these staff), and **Delete calendar** on the ones the team made. Under Your Google calendars, **Choose which calendars show** (49k). With a link added, **Your linked calendars**: each with ✎, ✕ and why it can't be read when it can't, and **Refresh**. Under it all, one **＋** (Add calendar) button: Connect Google Calendar (when nothing is connected), Choose your Google calendars, Add a Google calendar, Link another Google account, Add an Apple or Outlook calendar, Create a portal calendar (directors).
- **Appointment types**: each type's icon and colour; click one to change or remove it, **New type** to add one.
- **Clients**: each client by UCI with its colour; click one to pick a colour (or **Use the automatic color**). The colour shows on the board when appointments are colored by client (Colors and text).
- **Houses**: each house with its colour and icon; click one to rename it, change it or remove it, **＋ Add house** to add one. A house colour shows on every shift on the calendar and the floor view, and beside each person on the home page.
- **Colors and text** (everyone, each person's own): **Color appointments by** (Appointment type, Client, House or Calendar), **Appointment style** (Soft, Medium or Bold), **Text color** (Automatic, Prefer dark, Prefer light; a preferred colour is used only where it stays readable, and the panel says when some labels use automatic text instead), with a live preview of three days. Each change is saved as you make it, for you only, on any device; until you change anything you see the team's choice. **Reset settings** goes back to the team's choice (Undo on the message). Staff shifts keep their house colours.

Staff and families see two tabs: Calendars (Google Calendar, their Google calendars and the ＋ Add calendar) and Colors and text.

Colors and text is only in Calendar settings (the gear); the Calendar page has no button of its own for it. The Calendar page's week and month follow your choice.

A window opened from Calendar settings (a calendar's page, Add a Google calendar, a type, a client colour) has **‹ Back** to return to it, and saving it goes back there too.

### Customize your home page

The gear on Home opens it (staff and families have it too; attention icons are for directors). Houses are in Calendar settings (Edit houses at the bottom goes there).

- **Look**: Clear agenda (light header, numbers in tiles) or Bold overview (green header, sections in a grid).
- **Today's schedule**: List, Timeline or Month.
- **Numbers at the top**: up to 4.
- **Pin what's next at the top**.
- **Sections**: tick, drag or use the arrows; **Add your own section**.
- **This week's progress**: tick what it counts (the weekly checklist, tasks, water temperatures, fire drills, inspections, incidents, appointments, trainings, certifications, notes, documents, and each of the team's logs that is due, with how often). Directors also set the weekly targets for water temperatures and fire drills, which are the team's: a name, how many and how often (a day, a week or a month).
- **Attention icons** (directors): the icon and colour for each kind of item that needs attention; click one to change it.
- An icon opened from here has **‹ Back**, and saving it comes back here with your other changes still waiting to be saved.

**Save** keeps it for you on every device. Directors also get "Team default for: Directors, Staff, Families", which sets what each role sees until each person sets up their own.

### Search, help and the rest of the top bar

- **Search** ("Search clients by UCI, staff, appointments"): type two or more letters. Press / to jump to it.
- **Help and support** (the ? button, or the sidebar footer): write to support@aiparagonconsulting.com.
- **Pilot agreement** (sidebar footer): read the agreement.
- A red **!** button appears if something did not save. Click it to see what and why.

---

## 3. How do I…

### Getting in

**1. Start a new team.**

1. Sign-in page > "Get your team started".
2. Team name, Your name, Your role, Work email, password > Create team account.
3. Answer the setup questions > Open my workspace. The first is "What's your role?" (Program leadership, Care provider, Family member or guardian, Just looking around). Program leadership then gives the organization name and kind of program, how many people it supports, what to organize first, and how it tracks things today.
4. Pilot Dashboard Agreement: legal entity name, license number(s), your name and title, tick > Continue.
5. Wait for AI Paragon's approval ("Your team is waiting for approval"). Check again asks now; the page also opens by itself once it is approved.

**Approve or decline a new team (AI Paragon).** The email "New team waiting for approval" has Review and approve and Decline. Either opens a card on the portal's sign-in page with the team's details: Approve team approves it (the director is emailed), Decline asks once more (Yes, decline). Opening the link changes nothing by itself. A link for a team already decided says so.

**2. Join from an invite.** Open the emailed link > choose a password (or enter your existing one) > "Join <team name>" > accept the pilot agreement. Or Continue with Google, with the Google account of the invited address. "Already used" means sign in instead; "not valid" means ask the director for a new link.

**3. Reset a forgotten password.** Sign-in page > Forgot password? > email > Send reset link. The link works once, for an hour. The new password follows the rules above (the checklist shows them).

**4. Change your password.** Your name (sidebar) > Settings > Security > Change password.

**5. Sign out.** The power button on your name card, or profile > Sign out. This signs out this device only.

Leaving the portal also signs you out. Go to another website, close the tab or close the browser, and coming back (the Back arrow, the address, a bookmark) shows the sign-in page with your email filled in and "You were signed out when you left the portal." Reloading the page keeps you signed in, and so does opening the portal in a second tab while another tab is still signed in.

### Setup and settings

**6. Switch between Demo and Development.** Your name > Settings > Demo vs. Development > Demo or Development. Director only. The "Switch to Development" link in the Demo banner goes to the same card.

**7. Open the demo view.** Your name > Settings > Demonstration view > "Open the demo dashboard with sample data". Or add `?demo=1` to the portal address.

**8. See what staff or a family member see.** Your name > Settings > Switch view > Switch view > Care staff or Family member.

**9. Rename a menu item or a binder.** A page in the menu: your name > Settings > Dashboard page names > Rename pages > type the team's own name > Save names. Blank keeps the standard name. A binder: Documents (or Templates) > the gear (Customize layout) > click the binder's name > type the new name, for example what the regional center calls the Agency binder > Enter > Done editing. A binder can also be renamed from its ⋯ > Rename binder on Documents. Everyone sees the change.

**10. Customize the home page.** Home > the gear > Look, Today's schedule, numbers, sections > Save.

**11. Change reminders, alerts and the daily summary, or the Team alerts email.** Your name > Settings > Notifications > Notification settings (director). Three tabs:

- **Reminders**: Appointments (hours before), New tasks, Portal messages (after how long without a reply), Daily logs (check time).
- **Activity**: who is told when something happens.
- **Daily summary**: Never, Every day or Once a week, the time, who gets it, what it covers; "Preview mine" and "Email me a test copy".

For each, choose Who and How (In the portal, Email). Staff see their own under Settings > Notifications > What reaches me. SIR deadline alerts and the overdue digest go to the Team alerts email: your name (profile) > About > Team alerts > Add or edit.

**12. Add a house or an appointment type.** A house: Calendar > the gear (Calendar settings) > Houses > Add house (or Lists > Manage houses, which opens the same tab). For a type: Calendar > the gear (Calendar settings) > Appointment types > New type. The + next to Type in the appointment form also adds a type.

### People

**13. Add a client.** Clients > Add client > Client ID (UCI, exactly 7 digits), Age, Home, Program, Guardian, Standing alerts (comma separated), How to support this person > Save client. A second window offers to add a progress note, IPP goals or the weekly checklist. A UCI already in use is refused.

**14. Edit a client's details.** Open the client > the gear (Customize layout) > Edit on the Face sheet card > Done editing. Director only.

**14b. Fill in a client's face sheet.** Open the client > Overview > Face sheet > Fill in details > fill in what you know > Save face sheet. The facility's address, phone and contact are shared by everyone in the same home. Keep the name, date of birth, Social Security and Medi-Cal numbers on the paper copy, and upload it with **Upload the paper face sheet**.

**14a. Add a client's photo.** Open the client > Overview > Face sheet > Upload photo, or Take a photo on a phone or tablet. It goes in their Agency binder, Face Sheet folder. To change it, add a new one (Change photo); to take it off, delete it from that folder.

**15. Add a staff member and invite them.** Staff > Add staff > fill in the form, including the work email, keep "Email them an invite to sign in" ticked > Add staff member.

**16. Invite someone already on the roster.** Staff > their name > turn on edit mode (the gear, Customize layout) > Invite to the portal (or Edit details > Invite) > check the email > Create invite link > Email the invite now. Copy link, Gmail draft and Mail app are there too.

**17. Invite another director.** Your name > Settings > Team access > Invite a director > Full name, Email, Access level (Director or Administrator, both director access), Title > Create invite link > Email the invite now.

**17a. Make someone a Nurse or an Administrator.** Staff > their name > Access level > pick one > Save (or Add staff / Edit details > Access level). Administrator is director access, which comes with an invite: send them one (Invite) after picking it. To take director access away from someone who already signed in as an Administrator, remove their sign-in (Settings > Team access) and invite them again as Staff or Nurse.

**18. Remove someone's sign-in.** Your name > Settings > Team access > Remove > Remove access. Their sign-in stops opening the workspace and any invite sent to them stops working. Their staff record stays.

**19. Limit which clients a staff member can open.** Staff > their name > Client access > "Only these clients:" > tick them > Save access.

**20. Add or change a shift.** Staff > Add shift, or Calendar > Add item > Shift > staff member, date, start, end, house > Add shift. To change one, click the person on the calendar day plan. An end time earlier than the start means the shift ends the next day. The staff member is notified.

**21. Add a certification.** Staff > their name > Certifications > Add credential > name and expiry date > Save. Staff can add their own on their profile.

**22. Assign onboarding.** Training & onboarding > Onboarding checklists > open one > Share with a new hire > pick the person > Share checklist. Or Staff > their name > Share onboarding steps > tick the steps > Share with them. Sharing another checklist adds its steps to what the person already has; their ticks stay. New staff get the team's steps automatically. The new hire ticks the steps on their profile's Onboarding tab (or My shift > Your training > Onboarding checklist > Open); you see their progress on their staff page.

**23. Assign a training course.** Training & onboarding > open the course > Assign, or Staff > their name > Assign a course (or ＋ Course, which also offers **Create a new training** in the form builder with that person assigned). It shows on their My shift page under Training to finish, and they are told. Remind outstanding nudges anyone not finished.

**24. Get staff to acknowledge a guide.** Training & onboarding > Readiness guides > Add guide > the title, the guide, any questions > Create. Staff click Acknowledge on My shift, answer the questions and sign with their full name. Open the guide to see who has (and their answers), and use Remind pending.

### Daily work

**25. Assign or add a task.** Tasks > Assign task (director) or Add task (staff) > Task, Assign to, Due date, Client (optional), Priority, Category > Assign task. Or Calendar > Add item > Reminder or task.

**26. Finish a task.** Tick its box on Tasks, or open it > Mark done. "Sign off as <name>" records a signed sign-off.

**27. Add an appointment, event or meeting.** Calendar > Add item > Appointment (or Home > Add appointment, or the client's Appointments tab). Fill in Client, Type, Title (blank stays anonymous), Calendar, Date, Time, Duration, Provider, Location, Preparation note, and "Also send to Google Calendar" (ticked by default) > Save appointment. On a computer the window shows it all in two columns, without scrolling. For a team event or meeting: Calendar > Add item > Event or outing (or Meeting); Client stays "No one client (the whole team)" unless you pick one > Save event or Save meeting.

**28. Reschedule or cancel an appointment.** Click it on the calendar. Reschedule: new date and time > Save new time. Cancel: Cancel appointment (Restore appointment undoes it). A connected Google Calendar is updated too.

**29. Log where a client was.** Accountability > pick a mark (C, D, H, V or I) > click or drag across the hours in the client's row. For details (who with, why): Add details > click the hour, or ＋ Where someone was > Person, Date, From, To, Where, Who they were with, Why, Notes, On the weekly sheet > Log it. Print the sheet or File this week when the week is done.

**30. Record vitals or a daily-living log.** The client > Care > pick the day > Record vitals (save with Record) or Log an activity (save with Log it). The buttons may carry the team's own words.

**30a. Set up a client log (director).** Any client > Care > ＋ New client log (or edit mode > Add notes > Client log) > Log name, Button text (blank: Add an entry), the fields each entry records (a name and an answer type each: Short answer, Paragraph, Number with an optional unit, Pick one with choices separated by commas, Yes or no, Time; ＋ Add a field, ↑ ↓ to reorder, ✕ to remove) and Which clients (Every client, or Only these clients by UCI) > Create log. Every entry also keeps the date, time, who recorded it and notes. To change it later: edit mode > ✎ Edit log on its bar (renaming the bar's title renames the log for the team). Remove log takes it off every Care tab and keeps its entries; Restore at the bottom of the Care tab brings it back.

**30b. Fill in a client log.** The client > Care > pick the day > the log's button > fill in what applies > Save entry. Click a row to change it (Save changes) or delete it.

**30c. Change a log button's words (director).** Turn on edit mode on the client's Care tab or the Safety log > click the button's words > type > Enter. Empty the box to get the standard words back.

**31. Write a progress note.** The client > Overview > Progress notes > Write note > note and category > Save note. For a goal: IPP goals & notes > Open goal & notes > Progress note > Save changes.

**32. File an incident or SIR.**

1. Start from My shift > Report an incident (staff), or the client page > Report incident.
2. Pick the client (UCI) and Type. The type's protocol steps and who to call appear, and the boxes for that type are marked further down.
3. Severity (Minor, Moderate, Serious), who has been told, and where the completed SIR files (the client's Agency binder, SIR folder, unless you pick another of their binders or folders).
4. Fill in Alta's Special Incident Report (ACRC 552x), section by section: Report submitted by, Client information (date and time of the incident), Medical information, Alleged perpetrator, Location, Vendor, Agencies notified (name, phone and date for each), Law enforcement, Residence type, Type of incident (check every box that applies), then the Description of incident (required), Action taken/planned and Prevention. The buttons along the top jump to each section. Much of it is already filled in: who is filing, the team, today, the client's UCI, sex from the face sheet, and the home's address and phone. The client's name and date of birth are not asked; write them on the printed copy.
5. File report.

The written-report clock starts (24 hours unless the protocol says otherwise) and the protocol walkthrough opens. The completed SIR is filed in the client's binder. If you close the window before filing, what you typed comes back the next time you open Report incident on that visit (Start over clears it).

**33. Follow up and close an incident.** The client > Incidents > the report. Click Mark notified for each required notification (regional center, guardian, licensing written report), add follow-up notes, work through Protocol steps, then Close report.

**34. Print or update a SIR.** Open the incident. At the bottom are two print buttons: Print SIR (Alta's form, every box shown, ticked ones marked), and a UCI-only version beside it. Use the UCI-only one for anything going outside the team. Open the SIR shows the filed form; Edit the SIR changes it (for example the date the regional center was notified, or a police report number) on the same document. Send it to the ACRC SIR desk within 24 hours (sdesk@altaregional.org).

**35. Log a fire drill or water temperatures.** Safety log > Fire drill log > Log a drill, or Water temperature log > Add reading > fill in each line > Complete & file to logs. It files to the Facility binder and the log updates.

**36. Run an inspection.** Safety log > Logs due > the inspection's **Start** (or the team's words for it) > answer each line > Complete & file to logs.

**36b. Print or download the safety logs for a period.** Safety log > Pick dates > a quick pick (Last 3 months, This year, Last year, Last 3 years) or a from and a to > the first card: **Print this period**, or **Spreadsheet (Excel)**.

**37. Upload a signed paper log.** Safety log > Signed paper logs > Upload signed log. To get paper first: open the log > Print for wet signatures.

### Forms and documents

**38. Upload a paper form as a template.**

1. Templates > Upload a form > "A blank form".
2. Choose the PDF, or a photo or scan of the paper form (on a phone, take a photo).
3. Pick the language the form is in, a Template name, and where to keep it > Set up the form.
4. Check each box found: name it, change its kind, move or resize it. Add any it missed from "Add a box".
5. Save template.

Use the blank form, not a filled-in copy. "Find boxes" looks again later.

**39. Build a template from scratch.** Templates > Create new template > Template name > add fields from "Add a field" > Save template.

**40. Fill in and sign a form.**

1. Open it: Templates > **Fill out** on the form's row (or its ⋯ > Fill it in); or for a client, the binder's tab > New from template > Start; or for staff, My shift > Documents assigned to you > Open & fill.
2. Type the answers. For a signature: Sign here > draw with a mouse or finger (or Type instead) > Use this signature.
3. Then:
   - **Save draft**: pick the name, binder, folder, and optionally a client or staff file > Save to binder. Come back to it any time.
   - **Sign and finalize**: confirm, and if it is not filed yet, pick where it goes. A finalized copy cannot be changed by anyone. A client's binder (Daily Logs, Medical, Agency, Behavioral) needs the client picked too; papers for the home itself go in the Facility binder.
   - A form marked **Sign in ink** (wet signature only) has no Sign and finalize. **⎙ Print to sign in ink**, have it signed by hand, then **⇧ Upload the signed copy** (also on its row on Templates): the upload window opens on the form's own binder and folder, titled "<form> — signed". For a client's binder it first asks which client (the title then ends with their UCI). Uploading from a saved draft takes the draft out of In progress. Family members can print it but not upload.

**41. Find a signed form.** Documents > open the binder > click the folder's card; signed copies show "✓ Signed" with who and when. For a client: the binder's tab on their page, or Documents > Client binders > the client. Documents > Recent activity also lists recent signing.

**Carry on with a draft.** Templates > In progress > **Resume**.

**42. Change a signed form.** Open the signed copy > Copy as a new draft. The signed copy stays; edit and sign the new draft.

**43. Upload a document or completed form.** The client > the binder's tab > Upload (pick the folder), or Documents > Upload document (or **📷 Take a photo instead** at its top, on a phone), or Templates > Upload a form > "A completed or signed form" > choose a binder, a client's file or a staff member's file > File it. Up to 25 MB. Titles use the UCI, never names or dates of birth.

**44. Print a blank form.** Templates > the form's ⋯ > Print blank. In an editor: Print blank (uploaded forms) or Print preview (built forms).

**45. Assign a form to staff.** Templates > the form's ⋯ > Assign to staff > click names > Save assignment. They see it on My shift.

**46. Add a binder, a folder or a subfolder.** Documents > New binder > name > Create binder. For a folder: the binder's ⋯ > Add a folder (or ＋ Add a folder on the binder's page), type its name > Enter. For a subfolder: the folder's ⋯ > Add a subfolder. A binder every client gets: Documents > Client binders > ＋ New client binder.

**46a. Rename a folder, subfolder or document.** Turn on edit mode (the gear) > click its name > type > Enter. Or its ⋯ > Rename.

**46b. Print or download several documents.** Documents (or a client's binder tab) > open the binder > tick the documents (and folders) > Print or save as PDF, or Download files. A whole binder or folder: its ⋯ > Print or save as PDF, or Download files. In the window, untick what to leave out and use ↑ ↓ to set the print order. One document: its ⋯ > Print or save as PDF, or Download.

**46b2. Print or list the documents of a period.** Documents (or a client's binder tab) > open the binder or folder > **Filed** > a period (or Pick dates) > **☑ Pick all N shown** (or the header tick box on a client's tab) > Print or save as PDF, Download files, or **List as spreadsheet**.

**46c. File a paper document with a phone.** Documents > open the binder > Add a document > 📷 Take a photo instead > photograph each page > a title and where it goes > Save as PDF.

### Communication

**47. Message someone.** Top bar envelope > New message > To, Subject, Message > Send message. Or click their name under Team. Refer to clients by UCI only.

**48. Ask Ask Spectrum something.** Top bar Ask Spectrum > type > Enter. Or click the chip under any page title. To talk instead: Talk (the sound-wave button) > allow the microphone > ask out loud; End to finish (if the bar shows Tap to hear Ask Spectrum, tap it to turn the sound on). Say clients by number ("Client 2"), as the bar lists them.

**48a. Set up a binder from a photo or screenshot (directors).** Ask Spectrum > the picture button (left of the question box) > pick the photo or screenshot (or paste a screenshot into the question box, or drop a photo on Ask Spectrum) > type where it goes if you like > send. Ask Spectrum reads the binder's name, its folders and their subfolders, and says where they would go: a new binder on Documents (next to the Facility binder; it shows on Templates too), a new client binder in every client's files ("for every client"), a new staff binder in every staff member's files ("for every staff member"), or more folders in a binder you have (name it: "add these to the Medical binder"). **Add it** makes them; **Open it** then opens the binder. **Change it first** opens the picture next to the place, the binder's name and each folder: type over a name, **→** sets a folder in as a subfolder of the folder above (**←** back), **↑** **↓** move it, **✕** removes it, **＋ Add a folder** adds one; then **Add it**. A name another binder already has is refused. Folders that a binder already has are left as they are. Folders go one level down, as on Documents. Nothing in the picture is sent anywhere; if the picture reader can't load (no connection), it says so. A photo of the binder's contents sheet works too: Ask Spectrum reads the sheet only (not the table or the tabs around it), takes off the bullets, and keeps a name that runs on to a second line whole. Adding to a binder you have, it says which folders are there already; with nothing new it offers **Open it**. A picture with no names it can read: try a closer, straight-on photo in good light, or a screenshot.

**49. Connect Google Calendar.** Calendar > Connect Google Calendar (or Calendar > the gear (Calendar settings) > Connect) > pick the Google account > on Google's screen, click **Select all** (Google lists the three calendar permissions each with its own box, and they start unticked), then **Continue**. With all three ticked, you choose in the portal which of your calendars show, including ones shared with you. The first time on a computer, the portal first says what Google's screen will show: while Google finishes reviewing the part that lists all your calendars, Google may say "Google hasn't verified this app"; click **Advanced**, then the **Go to** link under it, to carry on (**Continue to Google**). Right after connecting, **Choose your Google calendars** opens with every calendar in the account (49k). It stays connected until Disconnect. Each person connects their own account. If the boxes were left unticked, the portal says "Google didn't give the portal access to your calendar" and shows a note with **Connect again** on the Calendar page, over Home's schedule and in Calendar settings: connect again and click Select all. If only "View events on all your calendars" was left unticked, Choose your Google calendars says calendars shared with you won't show their events, with **Connect again**. How the portal uses Google data is at np.aiparagonconsulting.com/privacy.html (Privacy, at the foot of the sign-in page and the sidebar). The portal reads that Google account's main calendar, from a week back to 45 days ahead, plus the calendars ticked in Choose your Google calendars. If **Refresh Google** says "No events from <day> to <day> on your main Google calendar", the events are on another calendar: tick it in **＋** (Add calendar) > **Choose your Google calendars**.

**49a. Show another of your Google calendars.** With Google connected: Calendar (or Home) > **＋** (Add calendar) > **Choose your Google calendars** > tick it > **Save** (49k): every calendar in the account is listed, yours and the ones shared with you. By its ID instead (when Choose can't list them, or on a computer with the list turned off): Choose your Google calendars > **＋ Add another Google calendar**, and paste the calendar's ID: in Google Calendar, Settings > under "Settings for my calendars" click the calendar > Integrate calendar > Calendar ID (an embed link works too) > **Add calendar**. It gets its own chip and colour, and its events show on the Calendar page and Home, only to you. Only calendars you own can be added by ID; one someone shared with you says "That calendar isn't yours" (tick it in Choose instead). Rename, recolour (✎) or remove (✕) it under Your Google calendars; removing it changes nothing in Google. Portal appointments go to your main Google calendar unless you pick this one (49k).

**49b. Hide a calendar.** Click its chip on the Calendar page or over Home's schedule. Click again, or **Show all**, to bring it back. To hide all of one Google account's calendars at once, click the account's name in front of its chips (in the All view).

**49c. Connect another Google account (a work and a personal one, say).** With Google connected: Calendar > **＋** (Add calendar) > **Link another Google account**, or Calendar > the gear (Calendar settings) > **＋** (Add calendar) > **Link another Google account** > pick the other Google account in Google's window > allow. Its calendar shows next to the first one's, only to you, and both stay connected until disconnected. Up to 5 accounts. To disconnect just one: Calendar > the gear (Calendar settings) > Your Google accounts > **Disconnect** on that account.

**49d. Switch views.** Over Home's schedule or on the Calendar page: **View** > **All**, **Portal** (only the team's calendars), one Google account (only its calendars), or **Linked** (only your Apple, Outlook and other linked calendars, once you added one). It holds while you stay on the page; Home and the Calendar page open on All each time.

**49e. Choose which Google account gets portal appointments.** Calendar > the gear (Calendar settings) > Your Google accounts > **Use for appointments** on that account. Appointments sent to Google from then on go there (the account marked **Main**), and its events can be edited from the portal. Appointments sent before stay in the account they went to, and changes to them still reach it.

**49f. Name a Google account.** Calendar > the gear (Calendar settings) > Your Google accounts > ✎ > a name (such as Work) and a colour > Save. Only you see it, on the View bar, the chips and the tag on its events. Nothing changes in Google.

**49g. Make a calendar of the team's own (directors).** Calendar > **＋** (Add calendar) > **Create a portal calendar** (or Calendar > the gear (Calendar settings) > **＋** (Add calendar) > **Create a portal calendar**) > a name (such as Therapy), a colour and an icon > Create calendar. Or, while adding an appointment, pick **＋ Create new calendar** at the bottom of its Calendar list and type the name.

**49h. Rename, recolour or delete a calendar, or choose who sees it (directors).** Calendar > the gear (Calendar settings) > Calendars > Portal calendars > click the calendar. Change the name, colour or icon, tick **Private** (only you see it), or under **Who sees it** pick **Only these staff** and tick them (directors always see every calendar) > Save. **Delete calendar** (only on calendars the team made) asks first; so does the **✕** beside each of those calendars in the Portal calendars list; its appointments move to the team's calendar. The team's calendar and your own can't be deleted. There is no separate Contractors list any more.

**49i. Give a client a colour (directors).** Calendar > the gear (Calendar settings) > **Clients** > click the client's UCI > a colour > Save. It shows when the board is coloured by client (Calendar settings > Colors and text > Client). **Use the automatic color** undoes it.

**49j. See one client's appointments.** Calendar > **All clients** (next to the search box) > the client's UCI. Pick All clients again to see everyone's.

**49k. Choose which Google calendars show, and where portal appointments go (keep personal appointments out).** With Google connected: Calendar (or Home) > **＋** (Add calendar) > **Choose your Google calendars**, or Calendar > the gear (Calendar settings) > Calendars > **Choose which calendars show**. Every calendar in the Google account is listed ("Loading your calendars from Google…" first): each account's **Main calendar**, your own calendars (**Yours**, for example "ENG Home") and the ones shared with you (**Shared with you · read only**). Tick the calendars to show in the portal. Untick **Main calendar** to keep a calendar of personal appointments out. Under **Portal appointments go to**, pick the calendar portal appointments are sent to (Also send to Google Calendar on an appointment): only a calendar you own can take them, and picking one ticks it. If the list can't be read (a connection made before the portal asked to see your list of calendars), a note says **To list every calendar here, connect Google again**: **Connect again**, click Select all on Google's screen, and the window opens again with the whole list. The calendars you chose stay as they are, and **＋ Add another Google calendar** still adds one by its ID (49a); ‹ Back returns with your ticks kept. If Google doesn't answer, **Try again**. If the main calendar is unticked while appointments still go to it, the window says so. **Save**. Only you see the choice. A main calendar that is unticked is still read when the portal has sent appointments to it, only to follow their moves and cancellations; none of its events show.

**49l. Add an Apple (iCloud) or Outlook calendar.** Calendar (or Home) > **＋** (Add calendar) > **Add an Apple or Outlook calendar**. Paste the calendar's link and, if you like, a name > **Add calendar**. Where to find the link: on an iPhone or iPad, Calendar > Calendars > ⓘ next to the calendar > turn on Public Calendar > Share Link > Copy (on a Mac, Control-click the calendar > Share Calendar > Public); in Outlook on the web, Settings > Calendar > Shared calendars > Publish a calendar > Can view all details > Publish > copy the ICS link; for a Google calendar in an account you don't connect, its Secret address in iCal format (Settings > the calendar > Integrate calendar). Links from Apple iCloud, Outlook and Google Calendar are accepted. The portal keeps the link on its server, never in the page, and reads the calendar to show its events on the Calendar page and Home, only to you, with a chip of its own. They are read only: an event opens its details here, and is changed in its own app. Anyone with such a link can see that calendar, so share it only here; turning the link off in Apple or Outlook stops it showing. Changes can take a while to show, since Apple and Outlook update these links on their own schedule. Up to 10 links. Rename or recolour one (✎), or remove it (✕, which deletes the link from the portal's server), under Calendar settings > Calendars > Your linked calendars; one that can't be read says why there. Families don't have this.

**50. Export a client's whole record.** The client > Export record > "Save as PDF" in the print window.

---

## 4. What leaves the portal

The rule: clients are named by UCI inside the portal and by nothing outside it. Anything sent out has every client's UCI, name and initials, any other 7-digit number, email addresses and phone numbers taken out.

### Google Calendar

When "Also send to Google Calendar" is ticked, Google gets:

- the title, with client names, initials and UCIs taken out
- the date, time and length
- the place, with the same taken out
- a fixed note: "From the care portal. Client details stay in the portal."

If the person's Google Calendar is connected, the event goes straight onto their own Google Calendar (the main one, or the calendar they picked under Choose your Google calendars), and rescheduling or cancelling follows it. If not, Google Calendar opens in a new tab, filled in, and they save it with one click.

With Google connected, the person's Google events (the main calendar of each Google account they connected, and any other Google calendars they added) show on the portal calendar and their home page, to them only. A calendar added by its ID is read with the account that owns it. A Google event whose title names a client is shown with initials. The portal reads those calendars, and writes only portal appointments, to the one calendar they go to. It asks Google for permission over events on calendars the person owns, and, read only, to see their list of calendars and the events on calendars shared with them (v12.67: switched on while Google is still reviewing those two, so Google's screen first says it hasn't verified the app). A shared calendar's events show, and portal appointments never go to it. Apple, Outlook and other calendar links (49l) show the same way, read only, and are read by the portal's server, which keeps the link.

### Ask Spectrum

With each question the page sends the question, a snapshot of the records the person can see, and the last few exchanges, through AI Paragon's server to the AI model (Claude). Before it leaves:

- each client becomes "Client 1", "Client 2" (the same number all session)
- each house becomes "Home A", "Home B"
- identity boxes on forms (name, date of birth, address, phone, email, insurance and ID numbers, emergency contact) become "[withheld]"
- UCIs, names, initials, emails and phone numbers are swapped out

A photo or screenshot of a binder or folders (48a) never goes anywhere: its words are read on the person's own device and only the binder and folder names it finds are kept, as the team's binders.

The answer comes back with the portal's own names put back. What does go out is the content of records without identifiers: appointments, notes, form answers, dates. Whether that needs more limits is an open decision (CLAUDE.md, Compliance rules). If the AI service cannot be reached, Ask Spectrum gives a simpler answer worked out on the page.

Talking (v12.49) goes through Vapi, the voice service AI Paragon's phone agents use, straight from the browser: the same labelled snapshot (no UCIs, names, initials or house names) goes to Vapi when the conversation starts, Vapi's speech service hears what the person says, and an AI model (OpenAI's GPT-4.1, through Vapi) answers out loud with the labels. Nothing is recorded and nothing is sent to AI Paragon's servers, except, when the voice check (v12.52) hears a fault in Ask Spectrum's voice, a note to AI Paragon with only the kind of fault and how far into the conversation it came. That check runs in the browser on Ask Spectrum's side of the call only (never the person's voice), and drops everything once it is done. What the person says is heard as they say it, before the portal can swap anything out, which is why the bar asks for numbers, not names.

### Emails

The portal does not write its emails. It names the kind of email and the recipient, and AI Paragon's server writes it from fixed wording.

- **Invite**: the team's name, the person's name and role, the one-time link, and that they can sign in any time at np.aiparagonconsulting.com afterwards.
- **Reminders and alerts**: that something is waiting and when. Never a client's name, ID or anything from their record. A task email gives the due date, not what the task is. A message reminder says a secure message is waiting, not what it says.
- **Daily or weekly summary**: counts only. It never names a client or a task.
- **SIR deadline alerts and the overdue digest**: how many and how soon, to the Team alerts address.
- **Password reset**: a link that works once, for an hour.

Messages between team members stay in the portal; their content is never emailed.

### Incidents

Filing an incident creates a notice in the portal only: the type, the house, the time and who reported it. No client ID and no description leave the portal.

### Uploaded forms

The box finder and word reader run on the person's own computer. Nothing about the form is sent anywhere to read it. The first time a language is used, the reader downloads its language data (about 7 MB for English) and keeps it.

### Printing

Printouts and PDFs are made by the browser on the person's computer. The SIR has a UCI-only print for sharing.

---

## 5. Limits and not built yet

- **No texting.** No SMS provider yet. Notification settings show Text as "coming soon".
- **No DocuSign.** Signatures are drawn or typed in the portal, and a finalized copy is locked with who signed and when. Anything needing wet ink can be printed. Whether the regional center accepts drawn signatures is still being confirmed.
- **Handwriting is not read.** On a photo of a filled-in form the writing is cleared and the boxes kept; a scanned PDF keeps its writing and the editor asks for a blank form. Upload blank forms.
- **Word files** cannot keep their look; they are read into an editable form. Save as PDF first to keep the original page.
- **File limits.** 25 MB per file. Only the first 20 pages of a PDF are kept.
- **No family sign-ins.** The family view is a preview only.
- **Live updates.** Only messages arrive on their own. Other changes by teammates show after a reload.
- **No incident types at the start.** A new team has none. The first report needs "＋ Create new…" under Type, or a protocol added first on the Incidents page (Incident protocols).
- **Official form layouts.** The real regional center template layouts are not loaded yet.
- **No medication tracking.** Medication records were removed; the MAR is a printable blank form, filled in and signed in ink on site, and the signed sheet is uploaded to the client's Medical binder, MAR folder (v12.74).
- **Invite and alert emails.** As of Oct 27 none had been seen arriving in production. If an invite does not arrive, use Copy link or Gmail draft in the invite window and send the link another way.
- **Google Calendar.** Google approved the calendar permission on Nov 5, 2026. Each person connects their own calendar. The appointment form says staff listed under "Only these staff" get a Google Calendar invite; the server sync behind that does nothing for current teams (CLAUDE.md section 2), so do not promise it. Each person's own connection is what works.
- **No phone app.** It runs in the phone's browser.
- **Sign-out** ends the sign-in on this device only.
- **If a sign-in runs out** (for example after a laptop sleeps), the portal shows the sign-in page with the reason, and changes that did not save are sent once the person signs back in.
