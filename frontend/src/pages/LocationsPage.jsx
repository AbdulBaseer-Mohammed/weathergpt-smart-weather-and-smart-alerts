import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, Plus, Search, Star, Trash2 } from 'lucide-react';
import { useWeather } from '../context/WeatherContext';
import { weatherApi } from '../services/api';

export function LocationsPage() {
  const navigate = useNavigate();
  const { savedLocations, activeLocation, selectLocation, saveLocationItem, removeSavedLocation } =
    useWeather();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSearch = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    setError('');
    try {
      const data = await weatherApi.search(query.trim());
      setResults(data);
      if (data.length === 0) setError(`No matching cities found for "${query.trim()}".`);
    } catch (err) {
      setError(err.response?.data?.detail || 'Location search failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-extrabold text-[#193D31] dark:text-white">Saved Locations</h2>
        <p className="text-xs text-[#64766C] dark:text-slate-400">
          Search cities via Open-Meteo Geocoding and switch your active dashboard location instantly.
        </p>
      </div>

      {/* Search & Add */}
      <div className="glass-card rounded-3xl p-5 space-y-4">
        <form onSubmit={handleSearch} className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search any city worldwide (e.g., Hyderabad, Vijayawada, Mumbai, Tokyo)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-slate-900/80 border border-slate-700 focus:border-cyan-400 focus:outline-none text-sm text-white"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-400 to-blue-600 text-slate-950 font-semibold text-sm"
          >
            {loading ? 'Searching...' : 'Search City'}
          </button>
        </form>

        {error && <p className="text-xs text-rose-300">{error}</p>}

        {results.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {results.map((item, idx) => (
              <div
                key={`${item.name}-${idx}`}
                className="rounded-2xl bg-slate-900/75 border border-slate-800 p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{item.name}</p>
                  <p className="text-xs text-slate-400 truncate">
                    {[item.admin1, item.country].filter(Boolean).join(', ')}
                  </p>
                  <p className="text-[11px] text-cyan-300 font-mono mt-0.5">
                    {item.latitude.toFixed(2)}, {item.longitude.toFixed(2)}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={async () => {
                      await selectLocation(item);
                      navigate('/');
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200"
                  >
                    View
                  </button>
                  <button
                    onClick={() => saveLocationItem(item)}
                    className="p-1.5 rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-400/30 hover:bg-cyan-500/25"
                    title="Save Location"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Saved List */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {savedLocations.length === 0 ? (
          <div className="sm:col-span-2 lg:col-span-3 glass-card rounded-3xl p-8 text-center text-xs text-slate-400">
            No saved locations yet. Search above and click + to save your favorite cities.
          </div>
        ) : (
          savedLocations.map((loc) => {
            const isActive = activeLocation.toLowerCase() === loc.city_name.toLowerCase();
            return (
              <div
                key={loc.id}
                className={`glass-card glass-card-hover rounded-3xl p-5 flex flex-col justify-between gap-4 ${
                  isActive ? 'border-cyan-400/50 shadow-glow' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-cyan-300" />
                      <h3 className="font-display font-bold text-lg text-white">{loc.city_name}</h3>
                      {loc.is_primary && <Star className="w-3.5 h-3.5 text-amber-300 fill-amber-300" />}
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      {[loc.admin1, loc.country].filter(Boolean).join(', ') || 'Saved coordinate'}
                    </p>
                    <p className="text-[11px] text-slate-500 font-mono mt-1">
                      {loc.latitude.toFixed(3)}, {loc.longitude.toFixed(3)} ({loc.timezone})
                    </p>
                  </div>
                  <button
                    onClick={() => removeSavedLocation(loc.id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-slate-900/60"
                    title="Remove saved location"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <button
                  onClick={async () => {
                    await selectLocation(loc);
                    navigate('/');
                  }}
                  className={`w-full py-2 rounded-xl text-xs font-semibold transition-colors ${
                    isActive
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                      : 'bg-slate-900/80 hover:bg-slate-800 text-slate-200 border border-slate-700'
                  }`}
                >
                  {isActive ? 'Active on Dashboard' : 'Switch to Location'}
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
