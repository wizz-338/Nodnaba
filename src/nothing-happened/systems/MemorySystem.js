import ClueSystem from './ClueSystem.js'

// Memories are found like clues but never needed: no puzzle, hint or door may
// ask for one (the tests check it). Later stories read them from the save.
export default class MemorySystem extends ClueSystem {}
