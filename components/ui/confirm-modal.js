"use client"

export default function ConfirmModal({ open, onClose, onConfirm, message }) {
  if (!open) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white p-6 rounded-lg w-[300px] text-center">
        <p className="mb-4">{message}</p>

        <div className="flex justify-between">
          <button onClick={onClose} className="px-4 py-2 bg-gray-300 rounded">
            Cancel
          </button>

          <button onClick={onConfirm} className="px-4 py-2 bg-red-500 text-white rounded">
            Confirm
          </button>
        </div>
      </div>
    </div>
  )
}
