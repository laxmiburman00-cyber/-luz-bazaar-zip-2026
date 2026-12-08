import React, { useState } from 'react';
import { 
  X, 
  Headphones, 
  PhoneCall, 
  MessageSquare, 
  Mail, 
  Clock, 
  CheckCircle2, 
  ChevronDown, 
  Send,
  HelpCircle,
  Package,
  RotateCcw,
  CreditCard
} from 'lucide-react';
import { OrderItem } from '../../data/bazaarProducts';

interface BazaarCustomerCareModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedOrder?: OrderItem | null;
}

interface ChatMessage {
  id: string;
  sender: 'user' | 'agent';
  text: string;
  time: string;
}

const FAQS = [
  {
    q: 'How can I track my Luz Bazaar delivery?',
    a: 'You can track all your orders directly under the "My Orders" tab on the bottom menu. You can see real-time updates from packing, courier transit, out for delivery to arrival.'
  },
  {
    q: 'What is the return & exchange policy?',
    a: 'Luz Bazaar offers an easy 7-day return and exchange policy from the date of delivery. Simply go to "My Orders", click "Return/Exchange", and our courier partner will pick up the item for free.'
  },
  {
    q: 'Which payment methods are accepted?',
    a: 'We accept 100% secure online prepaid payments including UPI (Google Pay, PhonePe, Paytm), Debit Cards, Credit Cards, and Net Banking across all Indian banks with instant dispatch.'
  },
  {
    q: 'When will I receive my refund?',
    a: 'Refunds for UPI, Card, and Net Banking payments are processed securely within 24 to 48 hours directly back to your original payment method or bank account.'
  }
];

export const BazaarCustomerCareModal: React.FC<BazaarCustomerCareModalProps> = ({
  isOpen,
  onClose,
  selectedOrder
}) => {
  const [activeTab, setActiveTab] = useState<'chat' | 'callback' | 'faq'>('chat');
  
  // Call Back Form State
  const [callbackPhone, setCallbackPhone] = useState('');
  const [callbackIssue, setCallbackIssue] = useState(selectedOrder ? `Order #${selectedOrder.orderNumber}` : 'Delivery Delay');
  const [callbackScheduled, setCallbackScheduled] = useState(false);
  const [callbackError, setCallbackError] = useState<string | null>(null);

  // Chat State
  const [inputMsg, setInputMsg] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: '1',
      sender: 'agent',
      text: selectedOrder 
        ? `Namaste! I am your Luz Bazaar Assistant. I see you need help with Order #${selectedOrder.orderNumber} (${selectedOrder.product.title}). How may I help you?`
        : 'Namaste! Welcome to Luz Bazaar Customer Care. How can we help you today with your shopping or order?',
      time: 'Just now'
    }
  ]);

  if (!isOpen) return null;

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputMsg.trim()) return;

    const userText = inputMsg.trim();
    const userMsg: ChatMessage = {
      id: Date.now().toString(),
      sender: 'user',
      text: userText,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setChatMessages(prev => [...prev, userMsg]);
    setInputMsg('');

    // Instant smart bot reply
    setTimeout(() => {
      let reply = "Thank you for reaching out! Our customer care representative is reviewing your request. For urgent issues, you can also call our toll-free helpline 1800 200 8989.";
      const lower = userText.toLowerCase();

      if (lower.includes('where') || lower.includes('order') || lower.includes('track') || lower.includes('delivery')) {
        reply = "Your order is in transit! You can see the live tracking link under 'My Orders' tab. Standard Delivery typically takes 5-14 business days.";
      } else if (lower.includes('return') || lower.includes('refund') || lower.includes('exchange')) {
        reply = "We offer a 7-day hassle-free return window. Simply go to 'My Orders' and click 'Request Return'. Our courier will pick up from your doorstep.";
      } else if (lower.includes('cancel')) {
        reply = "Orders can be cancelled before dispatch directly from 'My Orders' page with a single click!";
      }

      setChatMessages(prev => [
        ...prev,
        {
          id: (Date.now() + 1).toString(),
          sender: 'agent',
          text: reply,
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    }, 600);
  };

  const handleScheduleCallback = (e: React.FormEvent) => {
    e.preventDefault();
    const digits = callbackPhone.replace(/\D/g, '');
    if (digits.length < 10) {
      setCallbackError('Please provide a valid 10-digit mobile number.');
      return;
    }
    setCallbackError(null);
    setCallbackScheduled(true);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200 flex flex-col max-h-[90vh] animate-scaleUp">
        
        {/* Header */}
        <div className="bg-slate-900 text-white p-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-600/30 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base tracking-tight flex items-center gap-2">
                <span>Luz Bazaar Customer Care</span>
                <span className="bg-emerald-500 text-slate-950 text-[10px] font-black px-1.5 py-0.2 rounded-full">
                  24x7 Active
                </span>
              </h3>
              <p className="text-xs text-slate-400">Toll Free: 1800 200 8989 • support@luzbazaar.com</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-800 text-slate-400 hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Buttons */}
        <div className="bg-slate-100 p-1.5 flex gap-1 border-b border-slate-200 text-xs font-bold">
          <button
            onClick={() => setActiveTab('chat')}
            className={`flex-1 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'chat' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span>Live Help Chat</span>
          </button>

          <button
            onClick={() => setActiveTab('callback')}
            className={`flex-1 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'callback' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <PhoneCall className="w-4 h-4" />
            <span>Request Call Back</span>
          </button>

          <button
            onClick={() => setActiveTab('faq')}
            className={`flex-1 py-2 rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTab === 'faq' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <HelpCircle className="w-4 h-4" />
            <span>FAQs</span>
          </button>
        </div>

        {/* Tab 1: Live Chat */}
        {activeTab === 'chat' && (
          <div className="flex-1 flex flex-col overflow-hidden">
            {/* Quick Prompt Chips */}
            <div className="p-2.5 bg-slate-50 border-b border-slate-200 flex gap-2 overflow-x-auto text-[11px]">
              <button 
                onClick={() => setInputMsg('Where is my recent order?')}
                className="px-2.5 py-1 bg-white hover:bg-slate-100 rounded-full border border-slate-200 text-slate-700 whitespace-nowrap cursor-pointer shrink-0"
              >
                📦 Track My Order
              </button>
              <button 
                onClick={() => setInputMsg('How do I return or exchange an item?')}
                className="px-2.5 py-1 bg-white hover:bg-slate-100 rounded-full border border-slate-200 text-slate-700 whitespace-nowrap cursor-pointer shrink-0"
              >
                🔄 Return & Exchange
              </button>
              <button 
                onClick={() => setInputMsg('When will my refund be processed?')}
                className="px-2.5 py-1 bg-white hover:bg-slate-100 rounded-full border border-slate-200 text-slate-700 whitespace-nowrap cursor-pointer shrink-0"
              >
                💳 Refund Status
              </button>
            </div>

            {/* Chat Log */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/50">
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-xs shadow-2xs leading-relaxed ${
                      msg.sender === 'user'
                        ? 'bg-pink-700 text-white rounded-br-xs'
                        : 'bg-white border border-slate-200 text-slate-800 rounded-bl-xs'
                    }`}
                  >
                    {msg.text}
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1 px-1">{msg.time}</span>
                </div>
              ))}
            </div>

            {/* Message Input Form */}
            <form onSubmit={handleSendMessage} className="p-3 bg-white border-t border-slate-200 flex gap-2">
              <input
                type="text"
                value={inputMsg}
                onChange={(e) => setInputMsg(e.target.value)}
                placeholder="Type your message or query..."
                className="flex-1 bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-600 focus:bg-white"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send</span>
              </button>
            </form>
          </div>
        )}

        {/* Tab 2: Request Call Back */}
        {activeTab === 'callback' && (
          <div className="p-6 overflow-y-auto space-y-4">
            {callbackScheduled ? (
              <div className="text-center py-8 space-y-3">
                <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center mx-auto text-emerald-600">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <h4 className="font-extrabold text-base text-slate-900">Call Back Scheduled!</h4>
                <p className="text-xs text-slate-600 max-w-sm mx-auto">
                  Our customer service executive will call you at <strong>+91 {callbackPhone}</strong> within 15 minutes.
                </p>
                <div className="text-xs text-slate-500 font-mono bg-slate-100 py-1.5 px-3 rounded-lg inline-block">
                  Ticket ID: #CBK-{Math.floor(100000 + Math.random() * 900000)}
                </div>
              </div>
            ) : (
              <form onSubmit={handleScheduleCallback} className="space-y-4">
                <div>
                  <h4 className="font-extrabold text-sm text-slate-900">We'll call you right back</h4>
                  <p className="text-xs text-slate-500">Provide your number and issue for an instant priority call.</p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Your Mobile Number</label>
                  <div className="flex rounded-xl border border-slate-300 overflow-hidden">
                    <span className="bg-slate-100 px-3 py-2 text-xs font-bold text-slate-600 border-r border-slate-300 flex items-center">
                      +91
                    </span>
                    <input
                      type="tel"
                      maxLength={10}
                      value={callbackPhone}
                      onChange={(e) => {
                        setCallbackPhone(e.target.value.replace(/\D/g, ''));
                        if (callbackError) setCallbackError(null);
                      }}
                      placeholder="Enter 10-digit number"
                      className="flex-1 px-3 py-2 text-xs text-slate-900 focus:outline-none"
                      required
                    />
                  </div>
                  {callbackError && (
                    <p className="text-[11px] font-semibold text-rose-600 mt-1">{callbackError}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">What do you need help with?</label>
                  <select
                    value={callbackIssue}
                    onChange={(e) => setCallbackIssue(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:border-emerald-600"
                  >
                    <option value="Order Delivery Status">Order Delivery Status / Delay</option>
                    <option value="Return / Exchange Issue">Return / Exchange Pickup</option>
                    <option value="Refund Not Received">Refund Not Received</option>
                    <option value="Payment or COD Issue">Payment or COD Issue</option>
                    <option value="Product Quality Concern">Product Quality Concern</option>
                  </select>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 bg-pink-700 hover:bg-pink-800 text-white text-xs font-bold rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <PhoneCall className="w-4 h-4" />
                  <span>Request Priority Call Back</span>
                </button>
              </form>
            )}
          </div>
        )}

        {/* Tab 3: FAQs */}
        {activeTab === 'faq' && (
          <div className="p-5 overflow-y-auto space-y-3">
            <h4 className="font-extrabold text-sm text-slate-900 mb-2">Frequently Asked Questions</h4>
            {FAQS.map((faq, idx) => (
              <div key={idx} className="border border-slate-200 rounded-xl p-3.5 space-y-1.5 bg-slate-50/50">
                <h5 className="font-bold text-xs text-slate-900">{faq.q}</h5>
                <p className="text-xs text-slate-600 leading-relaxed">{faq.a}</p>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  );
};
