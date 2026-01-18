"use client";

import { useState } from "react";
import { useSession } from "@/hooks/useSession";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Bell, CheckCheck, Package, ShoppingBag, DollarSign, Star, Sparkles, MessageSquare, Send, Eye } from "lucide-react";
import { useVendorNotifications } from "@/hooks/useVendorNotifications";
import { toast } from "sonner";

const iconMap: Record<string, any> = {
  product: Package,
  order: ShoppingBag,
  withdrawal: DollarSign,
  review: Star,
  sponsorship: Sparkles,
  message: MessageSquare,
  default: Bell,
};

export default function VendorNotificationsPage() {
  const { data: session } = useSession();
  const { 
    notifications, 
    unreadCount, 
    isLoading: loading, 
    markAsRead, 
    markAllAsRead 
  } = useVendorNotifications();

  const [selectedNotif, setSelectedNotif] = useState<any>(null);
  const [replyMessage, setReplyMessage] = useState("");
  const [isSending, setIsSending] = useState(false);

  const handleOpenNotif = (notification: any) => {
    setSelectedNotif(notification);
    if (!notification.read) {
      markAsRead(notification.id);
    }
  };

  const handleSendReply = async () => {
    if (!replyMessage.trim()) return;
    
    setIsSending(true);
    try {
      const token = localStorage.getItem("bearer_token");
      const response = await fetch("/api/vendor/notifications/reply", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          message: replyMessage,
          originalNotificationId: selectedNotif.id,
          subject: `Reply to: ${selectedNotif.message.substring(0, 30)}...`
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to send reply");
      }

      toast.success("Reply sent to administration");
      setReplyMessage("");
      setSelectedNotif(null);
    } catch (error: any) {
      toast.error(error.message || "Something went wrong");
    } finally {
      setIsSending(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="space-y-4">
          {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-20" />)}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Notifications</h1>
          <p className="text-muted-foreground">{unreadCount} unread notification{unreadCount !== 1 ? "s" : ""}</p>
        </div>
        {unreadCount > 0 && (
          <Button variant="outline" onClick={() => markAllAsRead()}>
            <CheckCheck className="mr-2 h-4 w-4" /> Mark All as Read
          </Button>
        )}
      </div>

      <Card>
        <CardContent className="p-0">
          {notifications.length > 0 ? (
            <div className="divide-y">
              {notifications.map((notification: any) => {
                const Icon = iconMap[notification.type] || iconMap.default;
                return (
                  <div
                    key={notification.id}
                    className={`p-4 flex items-start gap-4 cursor-pointer hover:bg-muted/50 transition-colors ${!notification.read ? "bg-primary/5" : ""}`}
                    onClick={() => handleOpenNotif(notification)}
                  >
                    <div className={`p-2 rounded-full ${!notification.read ? "bg-primary/10" : "bg-muted"}`}>
                      <Icon className={`h-5 w-5 ${!notification.read ? "text-primary" : "text-muted-foreground"}`} />
                    </div>
                      <div className="flex-1">
                        <p className={`${!notification.read ? "font-semibold" : ""}`}>{notification.message}</p>
                        <p className="text-sm text-muted-foreground mt-1">
                          {new Date(notification.createdAt).toLocaleString()}
                        </p>
                      </div>
                    <div className="flex items-center gap-2">
                      {!notification.read && (
                        <Badge variant="secondary" className="text-xs">New</Badge>
                      )}
                      <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                        <Eye className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-16">
              <Bell className="h-16 w-16 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-xl font-semibold mb-2">No notifications</h3>
              <p className="text-muted-foreground">You're all caught up!</p>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Notification Detail Popup */}
      <Dialog open={!!selectedNotif} onOpenChange={(open) => !open && setSelectedNotif(null)}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {selectedNotif && (
                <>
                  <div className="p-2 bg-primary/10 rounded-full">
                    {(() => {
                      const Icon = iconMap[selectedNotif.type] || iconMap.default;
                      return <Icon className="h-5 w-5 text-primary" />;
                    })()}
                  </div>
                  <span>Notification Details</span>
                </>
              )}
            </DialogTitle>
            <DialogDescription>
              Received on {selectedNotif && new Date(selectedNotif.createdAt).toLocaleString()}
            </DialogDescription>
          </DialogHeader>

          {selectedNotif && (
            <div className="space-y-6 py-4">
              <div className="bg-muted/50 p-4 rounded-lg">
                <p className="text-sm leading-relaxed whitespace-pre-wrap">{selectedNotif.message}</p>
                
                {selectedNotif.type === 'withdrawal_approved' && selectedNotif.data?.proofImage && (
                  <div className="mt-4 border-t pt-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Proof of Payment</p>
                    <div className="relative aspect-video rounded-md overflow-hidden border bg-black">
                      <img 
                        src={selectedNotif.data.proofImage} 
                        alt="Proof of Payment" 
                        className="object-contain w-full h-full cursor-zoom-in"
                        onClick={() => window.open(selectedNotif.data.proofImage, '_blank')}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <h4 className="text-sm font-semibold flex items-center gap-2">
                  <MessageSquare className="h-4 w-4" />
                  Quick Reply to Admin
                </h4>
                <Textarea 
                  placeholder="Type your message here..." 
                  className="min-h-[100px] resize-none"
                  value={replyMessage}
                  onChange={(e) => setReplyMessage(e.target.value)}
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setSelectedNotif(null)}>Close</Button>
            <Button 
              onClick={handleSendReply} 
              disabled={!replyMessage.trim() || isSending}
              className="gap-2"
            >
              {isSending ? "Sending..." : "Send Reply"}
              <Send className="h-4 w-4" />
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
