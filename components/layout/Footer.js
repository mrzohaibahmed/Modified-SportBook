export function Footer() {
  return (
    <footer className="bg-navy text-white py-6 mt-auto">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <h3 className="text-lg font-bold text-orange mb-3">SportBook</h3>
            <p className="text-sm text-gray-300">
              Your premier destination for booking indoor sports facilities. Play your favorite sports anytime,
              anywhere.
            </p>
          </div>

          <div>
            <h4 className="text-base font-semibold mb-3">Quick Links</h4>
            <ul className="space-y-1.5 text-sm text-gray-300">
              <li>
                <a href="/" className="hover:text-orange transition-colors">
                  Home
                </a>
              </li>
              <li>
                <a href="/grounds" className="hover:text-orange transition-colors">
                  Browse Grounds
                </a>
              </li>
              <li>
                <a href="/about" className="hover:text-orange transition-colors">
                  About Us
                </a>
              </li>
              <li>
                <a href="/contact" className="hover:text-orange transition-colors">
                  Contact
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-base font-semibold mb-3">Contact Info</h4>
            <div className="text-sm text-gray-300 space-y-1.5">
              <p>Email: sportbook46@gmail.com</p>
              <p>Phone: 03331873588, 03008842674, 03101450645</p>
              <p>Address: Office No. 2, 6th Floor, 63 Building, Dream Gardens, Lahore, Pakistan</p>
            </div>
          </div>
        </div>

        <div className="border-t border-gray-700 mt-6 pt-6 text-center text-sm text-gray-300">
          <p>&copy; 2026 SportBook. All rights reserved.</p>
        </div>
      </div>
    </footer>
  )
}
