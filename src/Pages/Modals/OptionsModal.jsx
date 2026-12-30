import { useEffect, useRef, useContext } from "react";
import { useNavigate } from "react-router-dom";
import { Users, Star, Settings, User, LogOut } from "lucide-react";
import { AuthContext } from "../../context/AuthContext";

const OptionsModal = ({
  isOpen,
  onClose,
  onNewGroup,
  onStarredMessages,
  onOpenSettings,
  onOpenProfile,
}) => {
  const modalRef = useRef(null);
  const navigate = useNavigate();
  const { logout } = useContext(AuthContext);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (modalRef.current && !modalRef.current.contains(e.target)) {
        onClose();
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleOutsideClick);
    }

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
    };
  }, [isOpen, onClose]);

  const handleLogout = async () => {
    onClose();
    await logout();
    navigate("/login");
  };

  if (!isOpen) return null;

  return (
    <div
      ref={modalRef}
      className="absolute right-0 top-11 bg-[#202c33] text-white shadow-xl rounded-md w-52 max-w-[calc(100vw-1.5rem)] max-h-[75dvh] overflow-y-auto py-2 z-50 border border-gray-700"
    >
      <ul className="space-y-1 text-sm px-2">
        <li
          onClick={onNewGroup}
          className="flex items-center space-x-2 px-3 py-2 hover:bg-[#2a3942] rounded-md cursor-pointer"
        >
          <Users className="w-4 h-4 text-gray-300" />
          <span>New group</span>
        </li>
        <li
          onClick={onStarredMessages}
          className="flex items-center space-x-2 px-3 py-2 hover:bg-[#2a3942] rounded-md cursor-pointer"
        >
          <Star className="w-4 h-4 text-gray-300" />
          <span>Starred messages</span>
        </li>
        <li
          onClick={onOpenProfile}
          className="flex items-center space-x-2 px-3 py-2 hover:bg-[#2a3942] rounded-md cursor-pointer"
        >
          <User className="w-4 h-4 text-gray-300" />
          <span>Profile</span>
        </li>
        <li
          onClick={onOpenSettings}
          className="flex items-center space-x-2 px-3 py-2 hover:bg-[#2a3942] rounded-md cursor-pointer"
        >
          <Settings className="w-4 h-4 text-gray-300" />
          <span>Settings</span>
        </li>
        <hr className="border-gray-600 my-1" />
        <li
          onClick={handleLogout}
          className="flex items-center space-x-2 px-3 py-2 hover:bg-[#2a3942] rounded-md cursor-pointer text-red-400"
        >
          <LogOut className="w-4 h-4" />
          <span>Log out</span>
        </li>
      </ul>
    </div>
  );
};

export default OptionsModal;
