import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { websiteContent } from "../../data/content";
import { TeamMember } from "../../types";
import { collection, onSnapshot, query, orderBy } from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../../lib/firebase";

export default function About() {
  const { about, testimonials } = websiteContent;
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [aboutPhotos, setAboutPhotos] = useState<string[]>([]);

  useEffect(() => {
    const unsubTeam = onSnapshot(
      query(collection(db, "team"), orderBy("order", "asc")),
      (snapshot) => {
        const docs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as TeamMember));
        if (docs.length > 0) {
          setTeamMembers(docs);
        } else {
          const demoTeam = websiteContent.about.team.map(m => ({
            ...m, 
            id: `demo-${m.id}`, 
            isDemo: true,
            facebook: m.social?.facebook,
            instagram: m.social?.instagram
          }));
          setTeamMembers(demoTeam);
        }
      },
      (err) => {
        console.error("Firestore error in about team:", err);
        // Fallback already handled by logic above if docs.length is 0
      }
    );

    const unsubAboutPhotos = onSnapshot(
      query(collection(db, "about_photos"), orderBy("createdAt", "desc")),
      (snapshot) => {
        const docs = snapshot.docs.map(doc => (doc.data() as any).url);
        const fallbackImages = [
          "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&q=80&w=400",
          "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&q=80&w=400",
          "https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&q=80&w=400",
          "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&q=80&w=400"
        ];
        setAboutPhotos(docs.length > 0 ? docs : fallbackImages);
      },
      (err) => {
        console.error("Firestore error in about photos:", err);
        const fallbackImages = [
            "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&q=80&w=400",
            "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&q=80&w=400",
            "https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&q=80&w=400",
            "https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&q=80&w=400"
        ];
        setAboutPhotos(fallbackImages);
      }
    );

    return () => {
      unsubTeam();
      unsubAboutPhotos();
    };
  }, []);

  return (
    <div className="bg-black text-white min-h-screen pt-32 pb-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Top Section - Split Layout */}
        <div className="flex flex-col lg:flex-row items-center gap-12 mb-24">
          <motion.div
            initial={{ opacity: 0, x: -30 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="lg:w-1/2"
          >
            <h1 className="text-3xl md:text-5xl font-bold mb-6 text-white leading-tight">
              Crafting Timeless Visual Poetry
            </h1>
            <p className="text-gray-400 text-lg leading-relaxed mb-6 font-['Hind_Siliguri']">
              Chitroborno is recognized as one of the premier wedding photography teams in Bangladesh. We deeply understand the profound value of the fleeting, cheerful moments and raw emotions that weave through your special journey. We care about preserving your every special moment and emotion so that when you look back in the distant future, you can still experience the exact joy and love you felt in that moment.
            </p>
            <div className="w-12 h-0.5 bg-orange-500" />
          </motion.div>
          
          <motion.div
            initial="hidden"
            animate="visible"
            variants={{
              hidden: { opacity: 0, x: 30 },
              visible: { 
                opacity: 1, 
                x: 0,
                transition: { duration: 0.8, delay: 0.2, ease: [0.22, 1, 0.36, 1], staggerChildren: 0.2 }
              }
            }}
            className="lg:w-1/2 grid grid-cols-2 gap-4"
          >
            <div className="space-y-4">
              {aboutPhotos[0] && (
                <motion.img 
                  variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }}
                  whileHover={{ scale: 1.05, rotate: -2 }}
                  transition={{ duration: 0.4 }}
                  src={aboutPhotos[0]} 
                  alt="About Chitroborno" 
                  decoding="async"
                  className="w-full h-auto aspect-[4/5] object-cover rounded-lg cursor-pointer shadow-lg shadow-black/50" 
                />
              )}
              {aboutPhotos[1] && (
                <motion.img 
                  variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }}
                  whileHover={{ scale: 1.05, rotate: 2 }}
                  transition={{ duration: 0.4 }}
                  src={aboutPhotos[1]} 
                  alt="About Chitroborno" 
                  decoding="async"
                  className="w-full h-auto aspect-square object-cover rounded-lg cursor-pointer shadow-lg shadow-black/50" 
                />
              )}
            </div>
            <div className="space-y-4 pt-8">
              {aboutPhotos[2] && (
                <motion.img 
                  variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }}
                  whileHover={{ scale: 1.05, rotate: -2 }}
                  transition={{ duration: 0.4 }}
                  src={aboutPhotos[2]} 
                  alt="About Chitroborno" 
                  decoding="async"
                  className="w-full h-auto aspect-square object-cover rounded-lg cursor-pointer shadow-lg shadow-black/50" 
                />
              )}
              {aboutPhotos[3] && (
                <motion.img 
                  variants={{ hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0 } }}
                  whileHover={{ scale: 1.05, rotate: 2 }}
                  transition={{ duration: 0.4 }}
                  src={aboutPhotos[3]} 
                  alt="About Chitroborno" 
                  decoding="async"
                  className="w-full h-auto aspect-[4/5] object-cover rounded-lg cursor-pointer shadow-lg shadow-black/50" 
                />
              )}
            </div>
          </motion.div>
        </div>

        {/* Reviews Section (Marquee) */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="mb-24 overflow-hidden"
        >
          <div className="text-center mb-12">
            <h3 className="text-xl md:text-2xl text-white font-bold mb-4 font-['Hind_Siliguri']">
              Over 100 Beautiful Love Stories Captured
            </h3>
            <p className="text-gray-400 text-base md:text-lg max-w-3xl mx-auto">
              We've had the absolute honor of documenting the weddings of more than 100 amazing couples. Here is what some of our wonderful clients have to say about their experience with Chitroborno.
            </p>
          </div>
          
          <div className="relative flex overflow-hidden group">
            <div className="absolute top-0 bottom-0 left-0 w-16 md:w-32 bg-gradient-to-r from-black to-transparent z-10 pointer-events-none" />
            <div className="absolute top-0 bottom-0 right-0 w-16 md:w-32 bg-gradient-to-l from-black to-transparent z-10 pointer-events-none" />

            <motion.div
              className="flex gap-6 w-max px-3"
              animate={{ x: ["-50%", "0%"] }}
              transition={{ ease: "linear", duration: 120, repeat: Infinity }}
            >
              {[...testimonials, ...testimonials].map((testimonial, index) => (
                <div 
                  key={`${testimonial.id}-${index}`} 
                  className="w-[350px] md:w-[450px] shrink-0 bg-zinc-900/30 p-8 md:p-10 rounded-2xl border border-white/5 hover:border-white/20 transition-colors relative text-left"
                >
                  <h4 className="text-xl font-bold mb-4 text-white">{testimonial.name}</h4>
                  <p className="text-gray-400 text-base md:text-lg leading-relaxed font-['Hind_Siliguri']">
                    {testimonial.text}
                  </p>
                </div>
              ))}
            </motion.div>
          </div>
        </motion.div>

        {/* Story Continuation */}
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="mb-24 text-center max-w-4xl mx-auto"
        >
          <div className="flex items-center justify-center gap-6 mb-8">
            <div className="h-px bg-white/20 flex-1 max-w-[150px]" />
            <h2 className="text-3xl md:text-4xl font-medium text-white tracking-wide">
              Our History
            </h2>
            <div className="h-px bg-white/20 flex-1 max-w-[150px]" />
          </div>
          <div className="space-y-6 text-gray-400 text-lg leading-relaxed font-['Hind_Siliguri']">
            <p>
              In 2019, Chitroborno was born out of a profound love for storytelling and a dream to capture the purest, most authentic moments of human connection. To us, a wedding is far more than just an event; it is a beautiful celebration of two souls uniting, surrounded by the warmth of their closest family and friends.
            </p>
            <p>
              We strive to preserve the spiritual essence, the unscripted laughter, and the silent tears of joy that make your day unique. Our team is a carefully chosen family of passionate artists who view photography not merely as a profession, but as a lifelong dedication to freezing time and turning your fleeting moments into eternal art.
            </p>
          </div>
        </motion.div>

        {/* Team Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-100px" }}
          transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
          className="mb-16 text-center"
        >
          <h2 className="text-3xl md:text-5xl font-bold tracking-tight mb-4 text-white">
            We Present Our Team
          </h2>
          <div className="w-24 h-1 bg-orange-500 mx-auto rounded-full" />
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-12">
          {teamMembers.map((member, index) => (
            <motion.div
              key={member.id || index}
              initial={{ opacity: 0, y: 40, scale: 0.95 }}
              whileInView={{ opacity: 1, y: 0, scale: 1 }}
              viewport={{ once: true, margin: "-100px" }}
              transition={{ delay: index * 0.2, duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
              className="group flex flex-col items-center text-center"
            >
              <div className="w-48 h-48 md:w-64 md:h-64 overflow-hidden rounded-full mb-6 border-4 border-white/10 group-hover:border-orange-500/50 transition-colors duration-500">
                <img
                  src={member.photo}
                  alt={member.name}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                  loading="lazy"
                  decoding="async"
                />
              </div>
              <h3 className="text-2xl font-bold mb-1 text-white">
                {member.name}
              </h3>
              <p className="text-orange-500 text-sm font-semibold uppercase tracking-widest mb-4">
                {member.role}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
