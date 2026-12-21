package com.watermark.estudio.editor

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

object EditorStore {
    private const val PREFS_NAME = "wm_editor_store"
    private const val KEY_LUTS = "custom_luts"
    private const val KEY_RECIPES = "quick_recipes"

    fun loadLuts(context: Context): MutableList<LutEntry> {
        val raw = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_LUTS, null) ?: return mutableListOf()
        val list = mutableListOf<LutEntry>()
        try {
            val arr = JSONArray(raw)
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                list.add(
                    LutEntry(
                        id = o.getString("id"),
                        name = o.getString("name"),
                        filePath = o.getString("filePath"),
                        size = o.optInt("size", 33)
                    )
                )
            }
        } catch (_: Exception) {
            // Return empty safely
        }
        return list
    }

    private fun saveLuts(context: Context, list: List<LutEntry>) {
        val arr = JSONArray()
        for (item in list) {
            val o = JSONObject()
            o.put("id", item.id)
            o.put("name", item.name)
            o.put("filePath", item.filePath)
            o.put("size", item.size)
            arr.put(o)
        }
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_LUTS, arr.toString())
            .apply()
    }

    fun addLut(context: Context, entry: LutEntry) {
        val list = loadLuts(context)
        list.add(0, entry)
        saveLuts(context, list)
    }

    fun renameLut(context: Context, id: String, newName: String) {
        val list = loadLuts(context).map {
            if (it.id == id) it.copy(name = newName.trim().ifEmpty { it.name }) else it
        }
        saveLuts(context, list)
    }

    fun removeLut(context: Context, id: String) {
        val list = loadLuts(context).filterNot { it.id == id }
        saveLuts(context, list)
    }

    fun loadRecipes(context: Context): MutableList<QuickRecipe> {
        val raw = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_RECIPES, null) ?: return mutableListOf()
        val list = mutableListOf<QuickRecipe>()
        try {
            val arr = JSONArray(raw)
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                list.add(
                    QuickRecipe(
                        id = o.getString("id"),
                        name = o.getString("name"),
                        stateJson = o.getString("stateJson")
                    )
                )
            }
        } catch (_: Exception) {
            // Return empty safely
        }
        return list
    }

    private fun saveRecipes(context: Context, list: List<QuickRecipe>) {
        val arr = JSONArray()
        for (item in list) {
            val o = JSONObject()
            o.put("id", item.id)
            o.put("name", item.name)
            o.put("stateJson", item.stateJson)
            arr.put(o)
        }
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_RECIPES, arr.toString())
            .apply()
    }

    fun addRecipe(context: Context, recipe: QuickRecipe) {
        val list = loadRecipes(context)
        list.add(0, recipe)
        saveRecipes(context, list)
    }

    fun deleteRecipe(context: Context, id: String) {
        val list = loadRecipes(context).filterNot { it.id == id }
        saveRecipes(context, list)
    }
}
