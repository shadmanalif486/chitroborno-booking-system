import React from "react";
import { Link } from "react-router-dom";
import { Facebook, Instagram, Youtube } from "lucide-react";
import { websiteContent } from "../../data/content";

export default function Footer() {
  const { contact } = websiteContent;

  return (
    <footer className="bg-[#050505] py-6 md:py-8 border-t border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          
          {/* Social Icons */}
          <div className="flex items-center gap-4 flex-1 justify-center md:justify-start">
            <a
              href={contact.social.facebook}
              target="_blank"
              rel="noopener noreferrer"
              className="w-10 h-10 rounded-full bg-[#1877F2] flex items-center justify-center text-white hover:scale-110 transition-transform"
            >
              <Facebook className="w-5 h-5 fill-current stroke-none" />
            </a>
            <a
              href={contact.social.instagram}
              target="_blank"
              rel="noopener noreferrer"
              className="w-10 h-10 rounded-full flex items-center justify-center text-white hover:scale-110 transition-transform"
              style={{ background: 'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)' }}
            >
              <Instagram className="w-5 h-5" />
            </a>
            <a
              href={contact.social.youtube}
              target="_blank"
              rel="noopener noreferrer"
              className="w-10 h-10 rounded-full bg-[#FF0000] flex items-center justify-center text-white hover:scale-110 transition-transform"
            >
              <Youtube className="w-5 h-5" />
            </a>
          </div>

          {/* Logo */}
          <div className="flex-1 flex justify-center">
            <Link to="/admin">
              <img src="/logo.png" alt="Chitroborno Logo" className="h-24 md:h-32 w-auto object-contain" />
            </Link>
          </div>

          {/* Copyright */}
          <div className="flex-1 flex flex-col items-center md:items-end text-center md:text-right">
            <p className="text-gray-200 text-sm md:text-base font-light">
              &copy; {new Date().getFullYear()} Chitroborno. All Rights Reserved.
            </p>
            <a 
              href="https://chitroborno-booking-system.vercel.app/" 
              target="_blank" 
              rel="noopener noreferrer"
              className="text-orange-500 hover:text-orange-400 text-sm font-medium mt-1 transition-colors"
            >
              App
            </a>
          </div>

        </div>
      </div>
    </footer>
  );
}
