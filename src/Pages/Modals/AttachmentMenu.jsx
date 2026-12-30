import { useEffect, useRef } from "react";
import { FileText, Image, Camera, Headphones, User } from "lucide-react";

const options = [
  { icon: FileText, label: "Document", color: "text-purple-400" },
  { icon: Image, label: "Photos & videos", color: "text-blue-400" },
  { icon: Camera, label: "Camera", color: "text-pink-500" },
  { icon: Headphones, label: "Audio", color: "text-orange-400" },
  { icon: User, label: "Contact", color: "text-cyan-400" },
];

const AttachmentMenu = ({ isOpen, onClose, onOptionClick }) => {
  const menuRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      ref={menuRef}
      className="absolute bottom-14 left-3 w-48 max-w-[calc(100vw-1.5rem)] max-h-[60dvh] overflow-y-auto bg-[#202c33] text-white rounded-md shadow-xl py-2 z-50 border border-gray-700"
    >
      <ul className="space-y-1 text-sm px-2">
        {options.map((option) => {
          const OptionIcon = option.icon;
          return (
            <li
              key={option.label}
              className="flex items-center space-x-3 px-3 py-2 hover:bg-[#2a3942] rounded-md cursor-pointer"
              onClick={() => onOptionClick(option.label)}
            >
              <OptionIcon className={`w-4 h-4 ${option.color}`} />
              <span>{option.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default AttachmentMenu;
