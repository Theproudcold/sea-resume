import { defineStore } from 'pinia';
import type { ResumeSnapshot } from '@/types/custom-template';
import type { SavedRecipe } from '@/types/layout-template';
import type { ResumeData, TemplateMetadata } from '@/types/resume';
import {
  deleteResumeSnapshot,
  listResumeSnapshots,
  renameResumeSnapshot,
  saveResumeSnapshot,
} from '@/services/templates/CustomTemplateRepository';
import {
  deleteSavedRecipe,
  listSavedRecipes,
  renameSavedRecipe,
  saveSavedRecipe,
} from '@/services/templates/SavedRecipeRepository';
import {
  buildResumeSnapshot,
  resumeSnapshotToMetadata,
} from '@/utils/custom-template';
import {
  buildSavedRecipe,
  savedRecipeToMetadata,
  recipeFromCurrent,
} from '@/utils/layout-template';
import { builtinTemplates } from '@/data/builtin-templates';

export { builtinTemplates };

export const useTemplateStore = defineStore('template', {
  state: () => ({
    builtinTemplates,
    resumeSnapshots: [] as ResumeSnapshot[],
    savedRecipes: [] as SavedRecipe[],
    currentTemplateId: 'modern',
    loaded: false,
  }),

  getters: {
    templates(state): TemplateMetadata[] {
      return [
        ...state.savedRecipes.map(savedRecipeToMetadata),
        ...state.resumeSnapshots.map(resumeSnapshotToMetadata),
        ...state.builtinTemplates,
      ];
    },
    currentTemplate(): TemplateMetadata | undefined {
      return this.templates.find((template) => template.id === this.currentTemplateId);
    },
  },

  actions: {
    setCurrentTemplate(id: string) {
      this.currentTemplateId = id;
    },

    loadTemplateLibrary() {
      this.resumeSnapshots = listResumeSnapshots();
      // 版式库损坏只影响版式，不让已经读出的内容模板一起消失。
      try {
        this.savedRecipes = listSavedRecipes();
      } catch (error) {
        this.savedRecipes = [];
        this.loaded = true;
        throw error;
      }
      this.loaded = true;
    },

    saveCurrentRecipe(resume: ResumeData, input: { name: string; description?: string }): SavedRecipe {
      const template = buildSavedRecipe(recipeFromCurrent(resume), input);
      this.savedRecipes = saveSavedRecipe(template);
      this.loaded = true;
      return template;
    },

    importLayout(input: { name: string; description?: string; recipe: SavedRecipe['recipe'] }): SavedRecipe {
      const template = buildSavedRecipe(input.recipe, input);
      this.savedRecipes = saveSavedRecipe(template);
      this.loaded = true;
      return template;
    },

    renameSavedRecipe(id: string, name: string) {
      this.savedRecipes = renameSavedRecipe(id, name);
    },

    deleteSavedRecipe(id: string) {
      this.savedRecipes = deleteSavedRecipe(id);
    },

    findSavedRecipe(id: string): SavedRecipe | undefined {
      return this.savedRecipes.find((template) => template.id === id);
    },

    saveCurrentAsSnapshot(
      resume: ResumeData,
      input: { name: string; description?: string },
    ): ResumeSnapshot {
      const template = buildResumeSnapshot(resume, input);
      this.resumeSnapshots = saveResumeSnapshot(template);
      this.loaded = true;
      return template;
    },

    renameResumeSnapshot(id: string, name: string) {
      this.resumeSnapshots = renameResumeSnapshot(id, name);
    },

    deleteResumeSnapshot(id: string) {
      this.resumeSnapshots = deleteResumeSnapshot(id);
    },

    findResumeSnapshot(id: string): ResumeSnapshot | undefined {
      return this.resumeSnapshots.find((template) => template.id === id);
    },
  },
});
