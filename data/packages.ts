export interface PackageDetail {
  id: string;
  name: string;
  price: string;
  features: string[];
}

export interface PackageSubcategory {
  id: string;
  title: string;
  packages: PackageDetail[];
}

export interface PackageCategory {
  id: string;
  title: string;
  description?: string;
  packages?: PackageDetail[];
  subcategories?: PackageSubcategory[];
}

export const packageCategories: PackageCategory[] = [
  {
    id: 'wedding',
    title: 'Wedding Packages',
    subcategories: [
      {
        id: 'hindu-wedding',
        title: 'Hindu Wedding Packages',
        packages: [
          {
            id: 'hindu-1-day',
            name: '1 Day Event',
            price: '12,000/-BDT',
            features: [
              '1 Senior Photographer',
              '1 Cinematographer',
              '100 special edits with Unlimited Raw',
              'All photos are edited',
              '1 promo video & 1 Full video',
              'Duration: 6 Hours',
              'Everything will be provided through Pendrive',
              'Private online gallery for viewing and sharing images & video.'
            ]
          },
          {
            id: 'hindu-holud-wedding',
            name: 'Holud / Wedding',
            price: '30,000/-BDT',
            features: [
              '1 Senior Photographer',
              '1 Associate Photographer',
              '1 Senior Cinematographer',
              '200 special edits with Unlimited Raw',
              'All photos are edited',
              '2 promo video & 2 Full video',
              'Duration: 6 Hours (Per day)',
              'Everything will be provided through Pendrive',
              'Private online gallery for viewing and sharing images & video'
            ]
          },
          {
            id: 'hindu-holud-wedding-reception',
            name: 'Holud - Wedding - Reception',
            price: '45,000/-BDT',
            features: [
              '1 Core Photographer',
              '1 Senior Photographer',
              '1 Core Cinematographer',
              '300 special edits with Unlimited Raw',
              'All photos are edited',
              '3 promo video & 3 Full video.',
              'Duration: 6 Hours (Per day)',
              'Everything will be provided through Pendrive & 1 exclusive Canvara album(Photo-book) with glass cover (10 pages)',
              'Private online gallery for viewing and sharing images & video'
            ]
          },
          {
            id: 'hindu-1-day-premium',
            name: '1 Day Premium',
            price: '30,000/-BDT',
            features: [
              '2 Senior Photographer',
              '2 Core Cinematographer',
              'With Drone Shoot',
              '400 special edits with Unlimited Raw',
              'All photos are edited',
              '1 promo video & 1 Full video.',
              'Duration: 8 Hours',
              'Everything will be provided through Pendrive & 1 exclusive Canvara album(Photo-book) with glass cover (20 pages)',
              'Private online gallery for viewing and sharing images & video'
            ]
          }
        ]
      },
      {
        id: 'muslim-wedding',
        title: 'Muslim Wedding Packages',
        packages: [
          {
            id: 'muslim-1-day',
            name: '1 Day Event',
            price: '8,999/-BDT',
            features: [
              '1 Senior Photographer',
              '1 Cinematographer',
              '100 special edits with Unlimited Raw',
              'All photos are edited',
              '1 promo video & Full video',
              'Duration: 4 Hours',
              'Private online gallery for viewing and sharing images & video.'
            ]
          },
          {
            id: 'muslim-holud-wedding',
            name: 'Holud-Wedding',
            price: '20,000/-BDT',
            features: [
              '1 Senior Photographer',
              '1 Senior Cinematographer',
              '200 special edits with Unlimited Raw',
              'All photos are edited',
              '1 promo video & Full video',
              'Duration: 6 Hours',
              'Everything will be provided through Pendrive',
              'Private online gallery for viewing and sharing images & video'
            ]
          },
          {
            id: 'muslim-holud-wedding-reception',
            name: 'Holud-Wedding-Reception',
            price: '35,000/-BDT',
            features: [
              '1 Core Photographer',
              '1 Senior Photographer',
              '1 Core Cinematographer',
              'With Drone Shoot',
              '300 special edits with Unlimited Raw',
              'All photos are edited',
              '1 promo video & Full video.',
              'Duration: 6 Hours',
              'Everything will be provided through Pendrive',
              'Private online gallery for viewing and sharing images & video'
            ]
          },
          {
            id: 'muslim-1-day-premium',
            name: '1 Day Premium',
            price: '25,000/-BDT',
            features: [
              '2 Senior Photographer',
              '2 Core Cinematographer',
              'With Drone Shoot',
              '400 special edits with Unlimited Raw',
              'All photos are edited',
              '1 promo video & Full video.',
              'Duration: 6 Hours',
              'Everything will be provided through Pendrive & 1 exclusive Canvara album(Photo-book) with glass cover (20 pages)',
              'Private online gallery for viewing and sharing images & video'
            ]
          }
        ]
      },
      {
        id: 'christian-wedding',
        title: 'Christian Wedding Packages',
        packages: [
          {
            id: 'christian-1-day',
            name: '1 Day Event',
            price: '10,000/-BDT',
            features: [
              '1 Senior Photographer',
              '1 Cinematographer',
              '100 special edits with Unlimited Raw',
              'All photos are edited',
              '1 promo video & Full video',
              'Duration: 4 Hours',
              'Private online gallery for viewing and sharing images & video.'
            ]
          },
          {
            id: 'christian-holud-wedding',
            name: 'Holud-Wedding',
            price: '20,000/-BDT',
            features: [
              '1 Senior Photographer',
              '1 Senior Cinematographer',
              '200 special edits with Unlimited Raw',
              'All photos are edited',
              '2 promo video & 2 Full video',
              'Duration: 6 Hours (Per Day)',
              'Everything will be provided through Pendrive',
              'Private online gallery for viewing and sharing images & video'
            ]
          },
          {
            id: 'christian-holud-wedding-2',
            name: 'Holud-Wedding',
            price: '30,000/-BDT',
            features: [
              '1 Core Photographer',
              '1 Senior Photographer',
              '1 Core Cinematographer',
              'With Drone Shoot',
              '300 special edits with Unlimited Raw',
              'All photos are edited',
              '2 promo video & 2 Full video.',
              'Duration: 6 Hours (Per Day)',
              'Everything will be provided through Pendrive & 1 exclusive Canvara album(Photo-book) with glass cover (10 pages)',
              'Private online gallery for viewing and sharing images & video'
            ]
          },
          {
            id: 'christian-1-day-premium',
            name: '1 Day Premium',
            price: '25,000/-BDT',
            features: [
              '1 Core Photographer',
              '2 Senior Photographer',
              '2 Core Cinematographer',
              'With Drone Shoot',
              '400 special edits with Unlimited Raw',
              'All photos are edited',
              '1 promo video & Full video.',
              'Duration: 6 Hours',
              'Everything will be provided through Pendrive & 1 exclusive Canvara album(Photo-book) with glass cover (20 pages)',
              'Private online gallery for viewing and sharing images & video'
            ]
          }
        ]
      }
    ]
  },
  {
    id: 'pre-post-wedding',
    title: 'Pre-Post Wedding Packages',
    packages: [
      {
        id: 'pre-post-classic',
        name: 'Classic',
        price: '4,000/-BDT',
        features: [
          '1 Senior Photographer',
          '100 special edits with Unlimited Raw',
          'All photos are edited',
          'Duration: 2 Hours'
        ]
      },
      {
        id: 'pre-post-standard',
        name: 'Standard',
        price: '10,000/-BDT',
        features: [
          '1 Senior Photographer',
          '1 Core Cinematographer',
          '100 special edits with Unlimited Raw',
          'All photos are edited',
          'Duration: 4 Hours'
        ]
      },
      {
        id: 'pre-post-premium',
        name: 'Premium',
        price: '15,000/-BDT',
        features: [
          '1 Senior Photographer',
          'With Drone shoot',
          '1 Core Cinematographer',
          'Story base work',
          '300 special edits with Unlimited Raw',
          'All photos are edited',
          '1 promo (4-10 minutes)',
          'Duration: 8 Hours / 2 shifts'
        ]
      }
    ]
  },
  {
    id: 'only-photography',
    title: 'Only Photography Packages',
    packages: [
      {
        id: 'photo-basic',
        name: 'Basic',
        price: '5,000/-BDT',
        features: [
          '1 Photographer',
          '100 special edits with Unlimited Raw',
          'All photos are edited',
          'Duration: 4 Hours',
          'Private online gallery for viewing and sharing images & video.'
        ]
      },
      {
        id: 'photo-classic',
        name: 'Classic',
        price: '10,000/-BDT',
        features: [
          '1 Senior Photographer',
          '1 associate Photographer',
          '200 special edits with Unlimited Raw',
          'All photos are edited',
          'Duration: 5 Hours',
          'Private online gallery for viewing and sharing images & video.'
        ]
      },
      {
        id: 'photo-standard',
        name: 'Standard',
        price: '15,000/-BDT',
        features: [
          '1 Senior Photographer',
          '2 Core Photographer',
          '200 special edits with Unlimited Raw',
          'All photos are edited',
          'Duration: 5 Hours',
          'Everything will be provided through Pendrive',
          'Private online gallery for viewing and sharing images & video.'
        ]
      },
      {
        id: 'photo-premium',
        name: 'Premium',
        price: '20,000/-BDT',
        features: [
          '2 Core Photographer',
          '2 Senior Photographer',
          '300 special edits with Unlimited Raw',
          'All photos are edited',
          'Duration: 5 Hours',
          'Everything will be provided through Pendrive',
          'Private online gallery for viewing and sharing images & video.'
        ]
      }
    ]
  },
  {
    id: 'only-cinematography',
    title: 'Only Cinematography Packages',
    packages: [
      {
        id: 'cinema-basic',
        name: 'Basic',
        price: '4,000/-BDT',
        features: [
          '1 Cinematographer',
          '1 promo video & Full video',
          'Duration: 4 Hours',
          'Private online gallery for viewing and sharing video.'
        ]
      },
      {
        id: 'cinema-classic',
        name: 'Classic',
        price: '6,000/-BDT',
        features: [
          '1 Core Cinematographer',
          '1 promo video & Full video',
          'Duration: 4 Hours',
          'Private online gallery for viewing and sharing video.'
        ]
      },
      {
        id: 'cinema-standard',
        name: 'Standard',
        price: '10,000/-BDT',
        features: [
          '1 Senior Cinematographer',
          '1 promo video & Full video',
          'Duration: 6 Hours',
          'Everything will be provided through Pendrive',
          'Private online gallery for viewing and sharing video.'
        ]
      },
      {
        id: 'cinema-premium',
        name: 'Premium',
        price: '15,000/-BDT',
        features: [
          '1 Core Cinematographer',
          '1 Senior Cinematographer',
          '1 promo video & Full video',
          'Duration: 6 Hours',
          'Everything will be provided through Pendrive',
          'Private online gallery for viewing and sharing video.'
        ]
      }
    ]
  },
  {
    id: 'maternity',
    title: 'Maternity Packages',
    packages: [
      {
        id: 'maternity-basic',
        name: 'Basic',
        price: '6,000/-BDT',
        features: [
          '1 Senior Photographer',
          '1 Core Cinematographer',
          '100 special edits with Unlimited Raw',
          'All photos are edited',
          'Duration: 2 Hours',
          'Private online gallery for viewing and sharing images & video.'
        ]
      },
      {
        id: 'maternity-premium',
        name: 'Premium',
        price: '10,000/-BDT',
        features: [
          '1 Senior Photographer',
          '1 Core Photographer',
          '1 Senior Cinematographer',
          '100 special edits with Unlimited Raw',
          'All photos are edited',
          'Duration: 2 Hours',
          'Private online gallery for viewing and sharing images & video.'
        ]
      }
    ]
  },
  {
    id: 'rice-ceremony',
    title: 'Rice Ceremony Packages',
    packages: [
      {
        id: 'rice-ceremony-package',
        name: 'Rice Ceremony Package',
        price: '10,000/-BDT',
        features: [
          '1 Senior Photographer',
          '1 Senior Cinematographer',
          '100 special edits with Unlimited Raw',
          'All photos are edited',
          'Duration: 2 Hours',
          'Private online gallery for viewing and sharing images & video.'
        ]
      }
    ]
  },
  {
    id: 'outdoor-photography',
    title: 'Outdoor Photoshoot',
    packages: [
      {
        id: 'outdoor-classic',
        name: 'Classic',
        price: '1,000/-BDT',
        features: [
          '1 Photographer',
          '20 special edits with Unlimited Raw',
          'Duration: 1 Hours'
        ]
      },
      {
        id: 'outdoor-standard',
        name: 'Standard',
        price: '4,000/-BDT',
        features: [
          '1 Photographer',
          '1 Cinematographer',
          '50 special edits with Unlimited Raw',
          '1 Promo video',
          'Duration: 1 Hours'
        ]
      },
      {
        id: 'outdoor-premium',
        name: 'Premium',
        price: '8,000/-BDT',
        features: [
          '2 Photographer',
          '1 Cinematographer',
          '250 special edits with Unlimited Raw',
          'All photos are edited',
          '1 Promo video',
          'Duration: 4 Hours'
        ]
      }
    ]
  }
];
