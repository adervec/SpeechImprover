# Overlaps and interactions (house standard 27)

Where SpeechImprover and another app, or the hub, hold the same data, do the same job, or could
feed each other. A register for the maker to choose from: **an entry is not permission to build.**

    - [state] App + App: what overlaps -> what could be shared, and through what

Reviewed: 2027-01-01

- [done] SpeechImprover + Tachyread: Tachyread's read-aloud and narration sessions were invisible here -> SpeechImprover imports Tachyread's narration/speaking logs as scored sessions through `shared-speech.json` in the reader's cloud folder (Tachyread owns and writes it, SpeechImprover reads it on every sync, phone included), the old linked-folder import is retired
- [done] SpeechImprover + Tachyread: a Just speak sitting can read a Tachyread book from your place there and moves that place on afterwards -> Tachyread shares its recent books and places in `shared-reading-places.json` (Tachyread writes, we read); we send how far a sitting read in `shared-reading-moves.json` (we write, Tachyread applies a move only when newer and forward)
- [idea] SpeechImprover + Tachyread: SpeechImprover's reading projects and Tachyread's books are two text libraries -> open any Tachyread book as a reading project (beyond the recent ones Just speak sees); one passage library
- [idea] SpeechImprover + Tachyread: the halves / thirds / quarters "how did it hold up" analysis is written twice (Tachyread's typing-run splits, SpeechImprover's take splits and sitting chunks) -> one small shared splits helper in font.js
- [idea] SpeechImprover + Tachyread: Tachyread has its own read-aloud filler counter and pronunciation check, SpeechImprover scores fillers and clarity -> Tachyread hands the recording's measurements to one scorer instead of keeping a second, simpler one
- [idea] SpeechImprover + LanguageLab: LanguageLab needs speech capture and scoring that SpeechImprover already has (recorder, live analyser, attribute scores, the long-sitting engine) -> a shared speech module instead of a second copy
- [idea] SpeechImprover + hub: the app keeps its own day streak and weekly goal, and the hub draws streaks and habits from the session ledger -> the hub's numbers could replace the app's own, or the app could read the ledger so the two never disagree
- [idea] SpeechImprover + GymTracker + Tachyread: each has its own AI session-review channel with the same reply shape -> one shared review card (grade, strengths, fixes, next) in cowork.js
