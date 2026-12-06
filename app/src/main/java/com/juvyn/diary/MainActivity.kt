package com.juvyn.diary

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID

data class DiaryEntry(
    val id: String,
    val title: String,
    val body: String,
    val category: String,
    val date: String
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent { JuvynDiaryApp() }
    }
}

@Composable
fun JuvynDiaryApp() {
    val context = LocalContext.current
    val prefs = remember { context.getSharedPreferences("juvyn_diary", 0) }
    var entries by remember {
        mutableStateOf(loadEntries(prefs.getString("entries", "[]") ?: "[]"))
    }
    var title by remember { mutableStateOf("") }
    var body by remember { mutableStateOf("") }
    var category by remember { mutableStateOf("私人日记") }
    var filter by remember { mutableStateOf("全部") }
    var editingId by remember { mutableStateOf<String?>(null) }

    fun save() {
        val array = JSONArray()
        entries.forEach { e ->
            array.put(JSONObject().apply {
                put("id", e.id); put("title", e.title); put("body", e.body)
                put("category", e.category); put("date", e.date)
            })
        }
        prefs.edit().putString("entries", array.toString()).apply()
    }

    MaterialTheme(colorScheme = lightColorScheme(
        primary = Color(0xFF795548),
        secondary = Color(0xFFB07D62),
        background = Color(0xFFFFFAF5)
    )) {
        Surface(modifier = Modifier.fillMaxSize(), color = Color(0xFFFFFAF5)) {
            Column(modifier = Modifier.fillMaxSize().padding(18.dp)) {
                Text("JuvynDiary", fontSize = 30.sp, fontWeight = FontWeight.Bold, color = Color(0xFF604638))
                Text("记录生活，珍藏爱情，留住人生。", color = Color(0xFF8A7568))
                Spacer(Modifier.height(18.dp))

                Text(if (editingId == null) "写下今天" else "编辑日记", fontSize = 20.sp, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = title, onValueChange = { title = it },
                    modifier = Modifier.fillMaxWidth(), label = { Text("标题") },
                    singleLine = true
                )
                Spacer(Modifier.height(8.dp))
                OutlinedTextField(
                    value = body, onValueChange = { body = it },
                    modifier = Modifier.fillMaxWidth().heightIn(min = 100.dp),
                    label = { Text("写点什么……") }
                )
                Spacer(Modifier.height(8.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("分类：")
                    listOf("私人日记", "情侣日记", "人生记录").forEach { item ->
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            RadioButton(selected = category == item, onClick = { category = item })
                            Text(item, fontSize = 12.sp)
                        }
                    }
                }
                Button(
                    onClick = {
                        if (title.isNotBlank() || body.isNotBlank()) {
                            val date = SimpleDateFormat("yyyy-MM-dd HH:mm", Locale.getDefault()).format(Date())
                            entries = if (editingId == null) {
                                listOf(DiaryEntry(UUID.randomUUID().toString(), title.ifBlank { "无标题" }, body, category, date)) + entries
                            } else {
                                entries.map { if (it.id == editingId) it.copy(title = title.ifBlank { "无标题" }, body = body, category = category) else it }
                            }
                            save()
                            title = ""; body = ""; editingId = null
                        }
                    },
                    modifier = Modifier.fillMaxWidth()
                ) { Text(if (editingId == null) "保存日记" else "保存修改") }

                Spacer(Modifier.height(16.dp))
                Text("我的记录", fontSize = 20.sp, fontWeight = FontWeight.SemiBold)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("全部", "私人日记", "情侣日记", "人生记录").forEach {
                        FilterChip(selected = filter == it, onClick = { filter = it }, label = { Text(it, fontSize = 11.sp) })
                    }
                }
                val shown = entries.filter { filter == "全部" || it.category == filter }
                if (shown.isEmpty()) {
                    Text("还没有日记。写下第一篇，留住此刻吧。", modifier = Modifier.padding(top = 20.dp), color = Color.Gray)
                } else {
                    LazyColumn(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        items(shown, key = { it.id }) { entry ->
                            Card(modifier = Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = Color.White)) {
                                Column(Modifier.padding(12.dp)) {
                                    Text(entry.title, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                                    Text("${entry.category} · ${entry.date}", color = Color.Gray, fontSize = 11.sp)
                                    Spacer(Modifier.height(6.dp))
                                    Text(entry.body)
                                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                        TextButton(onClick = {
                                            title = entry.title; body = entry.body
                                            category = entry.category; editingId = entry.id
                                        }) { Text("编辑") }
                                        TextButton(onClick = {
                                            entries = entries.filterNot { it.id == entry.id }
                                            save()
                                        }) { Text("删除", color = Color(0xFFB3261E)) }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

private fun loadEntries(raw: String): List<DiaryEntry> {
    return try {
        val array = JSONArray(raw)
        (0 until array.length()).map { i ->
            val o = array.getJSONObject(i)
            DiaryEntry(
                o.optString("id"), o.optString("title"), o.optString("body"),
                o.optString("category", "私人日记"), o.optString("date")
            )
        }
    } catch (_: Exception) { emptyList() }
}
