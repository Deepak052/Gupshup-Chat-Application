import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Users, X, Loader2 } from "lucide-react";
import api from "../../utils/api";

const NewChatOverlay = ({
  isOpen,
  initialGroupMode = false,
  onClose,
  users,
  onStartChat,
}) => {
  const ref = useRef(null);
  const [search, setSearch] = useState("");
  const [selectedUsers, setSelectedUsers] = useState([]);
  const [groupName, setGroupName] = useState("");
  const [isGroupMode, setIsGroupMode] = useState(initialGroupMode);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsGroupMode(initialGroupMode);
      setError(null);
      setSearch("");
      setSelectedUsers([]);
      setGroupName("");
    }
  }, [isOpen, initialGroupMode]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        onClose();
      }
    };
    const handleEsc = (e) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleEsc);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, [isOpen, onClose]);

  const handleSelectUser = (user) => {
    if (isGroupMode) {
      setSelectedUsers((prev) =>
        prev.includes(user.id)
          ? prev.filter((id) => id !== user.id)
          : [...prev, user.id]
      );
    } else {
      onStartChat(user.id);
    }
  };

  const createGroupChat = async () => {
    if (!groupName.trim()) {
      setError("Group name is required.");
      return;
    }
    if (selectedUsers.length < 2) {
      setError("Select at least 2 users for a group chat.");
      return;
    }

    setCreating(true);
    setError(null);
    try {
      const res = await api.post("/chat/group", {
        name: groupName.trim(),
        users: selectedUsers,
      });

      if (res.data.success) {
        onStartChat(null, res.data.group);
      }
    } catch (err) {
      console.error("Error creating group chat:", err);
      setError(err.response?.data?.message || "Failed to create group chat.");
    } finally {
      setCreating(false);
    }
  };

  const filteredUsers = users.filter(
    (user) =>
      user.name.toLowerCase().includes(search.toLowerCase()) ||
      (user.email || "").toLowerCase().includes(search.toLowerCase())
  );

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex">
      <div
        ref={ref}
        className="w-full sm:w-96 md:w-80 lg:w-96 max-w-full h-[100dvh] bg-[#111b21] text-white flex flex-col overflow-hidden shadow-2xl border-r border-gray-700/60"
      >
        {/* Fixed Header & Inputs */}
        <div className="p-3 sm:p-4 flex-shrink-0 border-b border-gray-800/80 space-y-3">
          <div className="flex items-center space-x-3">
            {isGroupMode ? (
              <>
                <button
                  type="button"
                  aria-label="Back to new chat"
                  className="p-1.5 -ml-1.5 rounded-full hover:bg-[#2a3942] transition"
                  onClick={() => {
                    setIsGroupMode(false);
                    setSelectedUsers([]);
                    setGroupName("");
                    setError(null);
                  }}
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="text-base sm:text-lg font-semibold">New group</h2>
              </>
            ) : (
              <>
                <button
                  type="button"
                  aria-label="Close new chat"
                  className="p-1.5 -ml-1.5 rounded-full hover:bg-[#2a3942] transition"
                  onClick={onClose}
                >
                  <ArrowLeft className="w-5 h-5" />
                </button>
                <h2 className="text-base sm:text-lg font-semibold">New chat</h2>
              </>
            )}
          </div>

          {isGroupMode && (
            <input
              type="text"
              placeholder="Enter group name"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              className="w-full px-4 py-2 bg-[#202c33] border border-green-500/70 rounded-full focus:outline-none focus:border-green-400 text-sm placeholder:text-gray-400"
            />
          )}

          <input
            type="text"
            placeholder="Search name or email"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full px-4 py-2 bg-[#202c33] border border-gray-700 focus:border-green-500 rounded-full focus:outline-none text-sm placeholder:text-gray-400"
          />

          {error && (
            <div className="text-red-400 bg-red-500/10 border border-red-500/30 rounded-md px-3 py-2 text-xs">
              {error}
            </div>
          )}

          {isGroupMode && selectedUsers.length > 0 && (
            <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pt-1">
              {selectedUsers.map((userId) => {
                const user = users.find((u) => u.id === userId);
                return (
                  <div
                    key={userId}
                    className="flex items-center space-x-1.5 bg-green-600 text-white px-2.5 py-1 rounded-full preserve-color max-w-full"
                  >
                    <span className="text-xs truncate max-w-[140px]">
                      {user?.name || "Unknown"}
                    </span>
                    <button
                      type="button"
                      aria-label={`Remove ${user?.name || "user"}`}
                      onClick={() =>
                        setSelectedUsers((prev) =>
                          prev.filter((id) => id !== userId)
                        )
                      }
                    >
                      <X className="w-3.5 h-3.5 flex-shrink-0" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Scrollable Contacts List */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-2">
          {!isGroupMode && (
            <button
              type="button"
              className="w-full flex items-center space-x-3 hover:bg-[#2a3942] active:bg-[#2a3942] px-3 py-2.5 rounded-lg text-left transition mb-2"
              onClick={() => {
                setIsGroupMode(true);
                setError(null);
              }}
            >
              <div className="w-10 h-10 bg-green-600/20 rounded-full flex items-center justify-center flex-shrink-0">
                <Users className="text-green-500 w-5 h-5" />
              </div>
              <span className="text-sm font-medium">New group</span>
            </button>
          )}

          <h3 className="text-[11px] font-semibold tracking-wider text-gray-400 uppercase px-1 pb-1">
            Contacts on Gupshup ({filteredUsers.length})
          </h3>

          {filteredUsers.length > 0 ? (
            filteredUsers.map((user) => {
              const selected = selectedUsers.includes(user.id);
              return (
                <button
                  key={user.id}
                  type="button"
                  className={`w-full flex items-center space-x-3 cursor-pointer hover:bg-[#2a3942] active:bg-[#2a3942] p-2.5 rounded-lg text-left transition ${
                    selected ? "bg-[#2a3942] ring-1 ring-green-500" : ""
                  }`}
                  onClick={() => handleSelectUser(user)}
                >
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="w-10 h-10 sm:w-11 sm:h-11 rounded-full object-cover flex-shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate">{user.name}</p>
                    <p className="text-xs text-gray-400 truncate">
                      {user.status || "Available"}
                    </p>
                  </div>
                  {isGroupMode && selected && (
                    <span className="text-xs text-green-400 font-semibold flex-shrink-0">
                      ✓
                    </span>
                  )}
                </button>
              );
            })
          ) : (
            <div className="text-gray-400 text-sm text-center py-8">
              No contacts found.
            </div>
          )}
        </div>

        {/* Sticky Footer (Group Mode) */}
        {isGroupMode && (
          <div className="p-3 sm:p-4 border-t border-gray-800 flex-shrink-0 bg-[#111b21]">
            <button
              type="button"
              disabled={creating}
              className="w-full bg-green-600 hover:bg-green-700 active:bg-green-800 disabled:opacity-50 text-white py-2.5 rounded-full flex items-center justify-center gap-2 text-sm font-medium preserve-color transition"
              onClick={createGroupChat}
            >
              {creating && <Loader2 className="w-4 h-4 animate-spin" />}
              Create Group ({selectedUsers.length})
            </button>
          </div>
        )}
      </div>
      <div className="hidden sm:block flex-1" onClick={onClose} />
    </div>
  );
};

export default NewChatOverlay;
