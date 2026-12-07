import React from 'react';

interface SidebarToggleIconProps extends React.SVGProps<SVGSVGElement> {
  isExpanded: boolean;
}

const SidebarToggleIcon: React.FC<SidebarToggleIconProps> = ({ isExpanded, ...props }) => {
  const rotation = isExpanded ? 'rotate-0' : 'rotate-180';

  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`transition-transform duration-300 ${rotation} text-gray-500`}
      {...props}
    >
      <path
        d="M7 4C5.89543 4 5 4.89543 5 6V18C5 19.1046 5.89543 20 7 20H17C18.1046 20 19 19.1046 19 18V6C19 4.89543 18.1046 4 17 4H7Z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14 4V20"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
};

export default SidebarToggleIcon;
