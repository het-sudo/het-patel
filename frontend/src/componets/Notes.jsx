import { useEffect, useState, useCallback } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";
import { setAuthToken } from "../services/auth";

const API = "http://localhost:4000";

// Set auth token on load
const token = localStorage.getItem("token");
if (token) {
  setAuthToken(token);
}

export default function Notes() {
  const [notes, setNotes] = useState([]);
  const [form, setForm] = useState({ title: "", details: "" });
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  
  // Filter states
  const [searchQuery, setSearchQuery] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [isFiltering, setIsFiltering] = useState(false);
  
  const navigate = useNavigate();

  const fetchNotes = async (filters = {}) => {
    try {
      setLoading(true);
      
      // If there are filters, use the filter endpoint
      if (Object.keys(filters).length > 0 || searchQuery || dateFilter) {
        const params = new URLSearchParams();
        if (filters.search || searchQuery) params.append("search", filters.search || searchQuery);
        if (filters.dateFrom || dateFilter) {
          if (dateFilter === "today") {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            params.append("dateFrom", today.toISOString());
          } else if (dateFilter === "week") {
            const weekAgo = new Date();
            weekAgo.setDate(weekAgo.getDate() - 7);
            params.append("dateFrom", weekAgo.toISOString());
          } else if (dateFilter === "month") {
            const monthAgo = new Date();
            monthAgo.setMonth(monthAgo.getMonth() - 1);
            params.append("dateFrom", monthAgo.toISOString());
          }
        }
        const res = await axios.get(`${API}/filter?${params.toString()}`);
        setNotes(res.data.content || []);
        setIsFiltering(true);
      } else {
        const res = await axios.get(`${API}/getallnotes`);
        setNotes(res.data.content || []);
        setIsFiltering(false);
      }
    } catch (e) {
      setError("Failed to load notes. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      if (searchQuery || dateFilter) {
        fetchNotes({ search: searchQuery, dateFrom: dateFilter });
      } else {
        fetchNotes();
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery, dateFilter]);

  useEffect(() => {
    fetchNotes();
    
    // Check for editNote in sessionStorage (from Note.jsx)
    const editNoteData = sessionStorage.getItem("editNote");
    if (editNoteData) {
      try {
        const parsed = JSON.parse(editNoteData);
        setForm({ title: parsed.title, details: parsed.details });
        setEditingId(parsed.id);
        sessionStorage.removeItem("editNote");
      } catch (e) {
        console.error("Failed to parse editNote:", e);
      }
    }
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      if (editingId) {
        await axios.put(`${API}/update/${editingId}`, form);
        setEditingId(null);
      } else {
        await axios.post(`${API}/add`, form);
      }

      setForm({ title: "", details: "" });
      fetchNotes();
    } catch (e) {
      setError("Could not save note. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    setError("");
    try {
      await axios.delete(`${API}/delete/${id}`);
      fetchNotes();
    } catch (e) {
      setError("Could not delete note. Please try again.");
    }
  };

  const handleEdit = (note) => {
    setForm({ title: note.title, details: note.details });
    setEditingId(note._id);
  };

  const clearFilters = () => {
    setSearchQuery("");
    setDateFilter("");
    setIsFiltering(false);
  };

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 md:flex-row">
        <section className="w-full md:w-5/12">
          <div className="rounded-2xl bg-slate-900/80 p-6 shadow-lg border border-slate-800 backdrop-blur-sm">
            <h2 className="text-lg font-semibold text-white">
              {editingId ? "Edit note" : "Add a new note"}
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Capture quick thoughts or detailed ideas.
            </p>

            {error && (
              <p className="mt-4 rounded-md bg-red-900/40 border border-red-700 px-3 py-2 text-sm text-red-200 animate-pulse">
                {error}
              </p>
            )}

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-200 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  placeholder="Meeting notes, ideas..."
                  className="w-full rounded-md border border-slate-700 bg-slate-900/50 px-3 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-200 mb-1">
                  Details
                </label>
                <textarea
                  placeholder="Write your note details here..."
                  className="w-full rounded-md border border-slate-700 bg-slate-900/50 px-3 py-2.5 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                  rows="5"
                  value={form.details}
                  onChange={(e) =>
                    setForm({ ...form, details: e.target.value })
                  }
                  required
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="inline-flex items-center rounded-lg bg-gradient-to-r from-indigo-600 to-purple-600 px-4 py-2.5 text-sm font-semibold text-white shadow-lg hover:from-indigo-500 hover:to-purple-500 disabled:opacity-70 transition-all duration-200 transform hover:scale-105 active:scale-95"
                    disabled={saving}
                  >
                    {saving
                      ? editingId
                        ? "Updating..."
                        : "Adding..."
                      : editingId
                        ? "Update note"
                        : "Add note"}
                  </button>
                  {editingId && (
                    <button
                      type="button"
                      onClick={() => {
                        setForm({ title: "", details: "" });
                        setEditingId(null);
                      }}
                      className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-800/50 px-4 py-2.5 text-sm font-medium text-slate-100 hover:bg-slate-700 transition-colors"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        </section> 
        
        <section className="w-full md:w-7/12">
          {/* Filter Section */}
          <div className="mb-6 rounded-2xl bg-slate-900/60 p-4 border border-slate-800 backdrop-blur-sm">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="flex-1 relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                  <svg className="h-4 w-4 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <input
                  type="text"
                  placeholder="Search notes..."
                  className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-700 bg-slate-900/50 text-sm text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="px-4 py-2.5 rounded-lg border border-slate-700 bg-slate-900/50 text-sm text-slate-100 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 transition-all appearance-none cursor-pointer"
              >
                <option value="">All time</option>
                <option value="today">Today</option>
                <option value="week">This week</option>
                <option value="month">This month</option>
              </select>
              
              {isFiltering && (
                <button
                  onClick={clearFilters}
                  className="px-4 py-2.5 rounded-lg border border-red-700/50 bg-red-900/20 text-sm text-red-200 hover:bg-red-900/40 transition-colors flex items-center gap-1"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  Clear
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl font-semibold text-white">Your notes</h2>
              <p className="text-sm text-slate-400">
                {isFiltering ? `Showing ` : ""}{notes?.length || 0} saved{" "}
                {notes?.length === 1 ? "note" : "notes"}{isFiltering ? " (filtered)" : "."}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500"></div>
            </div>
          ) : notes && notes.length > 0 ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {notes.map((note, index) => (
                <article
                  key={note._id}
                  className="group relative rounded-2xl bg-gradient-to-br from-slate-900/80 to-slate-800/60 p-4 shadow-lg border border-slate-800 hover:border-indigo-500/50 transition-all duration-300 hover:shadow-indigo-500/10 hover:-translate-y-1"
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <div className="absolute top-0 left-0 w-1 h-full bg-gradient-to-b from-indigo-500 to-purple-500 rounded-l-2xl opacity-0 group-hover:opacity-100 transition-opacity"></div>
                  
                  <h3 className="text-base font-semibold text-white line-clamp-1 pr-8">
                    {note.title}
                  </h3>
                  <p className="mt-2 text-sm text-slate-400 line-clamp-3">
                    {note.details}
                  </p>

                  <div className="mt-4 flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="flex items-center gap-1">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      {note.createdAt
                        ? new Date(note.createdAt).toLocaleDateString()
                        : ""}
                    </span>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleEdit(note)}
                        className="rounded-md border border-slate-700/50 bg-slate-800/50 px-2.5 py-1 text-xs font-medium text-slate-100 hover:bg-indigo-600/20 hover:border-indigo-500/50 transition-colors"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(note._id)}
                        className="rounded-md border border-red-700/30 bg-red-900/20 px-2.5 py-1 text-xs font-medium text-red-200 hover:bg-red-900/40 transition-colors"
                      >
                        Delete
                      </button>
                    </div>
                  </div>

                  <Link
                    to={`/note/${note._id}`}
                    className="mt-3 inline-flex items-center text-xs font-medium text-indigo-400 hover:text-indigo-300 transition-colors group/link"
                  >
                    Open details
                    <svg className="w-3 h-3 ml-1 transform group-hover/link:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </Link>
                </article>
              ))}
            </div>
          ) : (
            <div className="mt-6 rounded-2xl border border-dashed border-slate-700 p-8 text-center bg-slate-900/30">
              <div className="flex justify-center mb-4">
                <svg className="w-12 h-12 text-slate-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </div>
              <p className="text-sm text-slate-400 mb-2">
                {isFiltering 
                  ? "No notes match your filters." 
                  : "You don't have any notes yet."}
              </p>
              {isFiltering ? (
                <button
                  onClick={clearFilters}
                  className="text-sm text-indigo-400 hover:text-indigo-300"
                >
                  Clear filters →
                </button>
              ) : (
                <p className="text-sm text-slate-500">Create your first one on the left.</p>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

