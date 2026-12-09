export {
  MAX_FACT_LENGTH,
  MEMORY_ANCHORS,
  type Memory,
  type MemoryAnchor,
  type MemoryChange,
  type MemoryPage,
  type NewMemory,
} from "./api";
export {
  MEMORIES_KEY,
  useAddMemory,
  useEditMemory,
  useForgetMemory,
  useMemories,
} from "./useMemories";

/** Where Settings shows what Eulen remembers: link here from anywhere a fact is mentioned. */
export const MEMORY_SETTINGS_HREF = "/settings#memory";
