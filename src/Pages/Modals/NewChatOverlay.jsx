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
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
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
        className="w-full md:w-80 h-full bg-[#111b21] text-white overflow-y-auto relative p-4 flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center space-x-3 mb-4">
          {isGroupMode ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setIsGroupMode(false);
                  setSelectedUsers([]);
                  setGroupName("");
                  setError(null);
                }}
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-lg font-semibold">New group</h2>
            </>
          ) : (
            <>
              <button type="button" onClick={onClose}>
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="text-lg font-semibold">New chat</h2>
            </>
          )}
        </div>

        {/* Group Name Input */}
        {isGroupMode && (
          <div className="mb-3">
            <input
              type="text"
              placeholder="Enter group name"
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              className="w-full px-4 py-2 bg-transparent border border-green-500 rounded-full focus:outline-none text-sm placeholder:text-gray-400"
            />
          </div>
        )}

        {/* Search */}
        <input
          type="text"
          placeholder="Search name or email"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full px-4 py-2 bg-transparent border border-green-500 rounded-full focus:outline-none text-sm placeholder:text-gray-400 mb-3"
        />

        {error && (
          <div className="text-red-400 bg-red-500/10 rounded-md px-3 py-2 text-xs mb-3">
            {error}
          </div>
        )}

        {/* Quick Actions */}
        {!isGroupMode && (
          <div className="space-y-2 my-2">
            <button
              type="button"
              className="w-full flex items-center space-x-3 hover:bg-[#2a3942] px-3 py-2 rounded-md text-left"
              onClick={() => {
                setIsGroupMode(true);
                setError(null);
              }}
            >
              <div className="w-8 h-8 bg-white/10 rounded-full flex items-center justify-center">
                <Users className="text-green-500 w-4 h-4" />
              </div>
              <span className="text-sm font-medium">New group</span>
            </button>
          </div>
        )}

        {/* Selected Users */}
        {isGroupMode && selectedUsers.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-3">
            {selectedUsers.map((userId) => {
              const user = users.find((u) => u.id === userId);
              return (
                <div
                  key={userId}
                  className="flex items-center space-x-1.5 bg-green-600 text-white px-2.5 py-1 rounded-full preserve-color"
                >
                  <span className="text-xs">{user?.name || "Unknown"}</span>
                  <X
                    className="w-3.5 h-3.5 cursor-pointer"
                    onClick={() =>
                      setSelectedUsers((prev) =>
                        prev.filter((id) => id !== userId)
                      )
                    }
                  />
                </div>
              );
            })}
          </div>
        )}

        {/* Contacts */}
        <h3 className="text-xs text-gray-400 uppercase my-2">
          Contacts on Gupshup
        </h3>
        <div className="space-y-2 flex-1 overflow-y-auto">
          {filteredUsers.length > 0 ? (
            filteredUsers.map((user) => {
              const selected = selectedUsers.includes(user.id);
              return (
                <div
                  key={user.id}
                  className={`flex items-center space-x-3 cursor-pointer hover:bg-[#2a3942] p-2 rounded-md ${
                    selected ? "bg-[#2a3942] ring-1 ring-green-500" : ""
                  }`}
                  onClick={() => handleSelectUser(user)}
                >
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="w-10 h-10 rounded-full object-cover"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{user.name}</p>
                    <p className="text-xs text-gray-400 truncate">
                      {user.status || "Available"}
                    </p>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="text-gray-400 text-sm">No contacts found.</div>
          )}
        </div>

        {/* Create Group Button */}
        {isGroupMode && (
          <div className="pt-3 border-t border-gray-700 mt-3">
            <button
              type="button"
              disabled={creating}
              className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white py-2 rounded-full flex items-center justify-center gap-2 text-sm font-medium preserve-color"
              onClick={createGroupChat}
            >
              {creating && <Loader2 className="w-4 h-4 animate-spin" />}
              Create Group
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default NewChatOverlay;
